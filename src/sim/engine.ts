import { stepCrossing } from './crossing';
import { computeFailSafe } from './failsafe';
import { buildOccupancyMap, recomputeOccupiedBlocks } from './occupancy';
import { approachSpeed, safeStoppingSpeed } from './kinematics';
import { computeSignals } from './signals';
import { topology } from './topology';
import { stepTurnout } from './turnout';
import type { Aspect, Block, Config, SimState, TrainState, Topology, TurnoutState } from './types';

const STOP_MARGIN = 0.6; // m short of a signal a train aims to stop
const TRAIN_COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6'];

// ---------------------------------------------------------------------------
// Initial state
// ---------------------------------------------------------------------------

function routeTotalLength(topo: Topology): number {
  return topo.mainRoute.reduce((sum, id) => sum + topo.blocks[id].length, 0);
}

/** Map a distance along the main route to a (block, offset). */
function distanceToPosition(dist: number, topo: Topology): { block: string; offset: number } {
  let d = dist % routeTotalLength(topo);
  for (const id of topo.mainRoute) {
    const len = topo.blocks[id].length;
    if (d < len) return { block: id, offset: d };
    d -= len;
  }
  const last = topo.mainRoute[topo.mainRoute.length - 1];
  return { block: last, offset: 0 };
}

export function createInitialState(config: Config, topo: Topology = topology): SimState {
  const n = Math.max(1, Math.min(TRAIN_COLORS.length, config.trainCount));
  const total = routeTotalLength(topo);
  const trains: TrainState[] = [];
  for (let i = 0; i < n; i++) {
    const pos = distanceToPosition((i * total) / n, topo);
    const train: TrainState = {
      id: `T${i + 1}`,
      label: `Train ${i + 1}`,
      color: TRAIN_COLORS[i % TRAIN_COLORS.length],
      frontBlock: pos.block,
      frontOffset: pos.offset,
      speed: 0,
      length: config.trainLength,
      occupiedBlocks: [pos.block],
      brakeOn: false,
      battery: 90 - i * 3,
      temperature: 28,
      hasTunnelPermission: false,
      routedVia: null,
    };
    train.occupiedBlocks = recomputeOccupiedBlocks(train, topo);
    trains.push(train);
  }

  return {
    time: 0,
    trains,
    signals: {},
    occupancy: buildOccupancyMap(trains, topo),
    crossing: { phase: 'OPEN', timer: 0, bell: false, barrierPos: 0 },
    turnout: {
      phase: 'IDLE',
      position: 'BYPASS',
      commanded: 'BYPASS',
      feedbackConfirmed: true,
      moveTimer: 0,
      permittedTrainId: null,
      lastShowEnd: -1e9,
    },
    alarms: [],
    failSafeActive: false,
  };
}

// ---------------------------------------------------------------------------
// Per-tick helpers
// ---------------------------------------------------------------------------

function nextBlockId(train: TrainState, block: Block, turnout: TurnoutState): string {
  if (block.diverge) {
    const goTunnel =
      train.id === turnout.permittedTrainId &&
      turnout.position === 'TUNNEL' &&
      turnout.feedbackConfirmed;
    return goTunnel ? block.diverge.tunnel : block.diverge.bypass;
  }
  return block.next ?? block.id;
}

function isBlockedByOthers(blockId: string, trains: TrainState[], exceptId: string): boolean {
  return trains.some((t) => t.id !== exceptId && t.occupiedBlocks.includes(blockId));
}

function desiredSpeed(
  remaining: number,
  aspect: Aspect,
  nextBlockLen: number,
  config: Config,
): number {
  let limit: number;
  let stopDist = Infinity;
  switch (aspect) {
    case 'RED':
      // RED means stop AT the signal (block boundary), not freeze in place:
      // the train may run up to the boundary, braking to a stop there.
      limit = config.maxSpeed;
      stopDist = remaining;
      break;
    case 'YELLOW':
      limit = config.maxSpeed;
      stopDist = remaining + nextBlockLen; // stop at the following (red) signal
      break;
    case 'SLOW':
      limit = config.slowSpeed;
      break;
    default:
      limit = config.maxSpeed;
  }
  const cap = stopDist === Infinity ? Infinity : safeStoppingSpeed(stopDist - STOP_MARGIN, config.braking);
  return Math.max(0, Math.min(limit, cap, config.maxSpeed));
}

function updateTelemetry(train: TrainState, config: Config, dt: number): void {
  const frac = config.maxSpeed > 0 ? train.speed / config.maxSpeed : 0;
  train.battery = Math.max(0, train.battery - (0.01 + 0.05 * frac) * dt);
  const targetTemp = 26 + 22 * frac + (train.brakeOn ? 4 : 0);
  train.temperature += (targetTemp - train.temperature) * Math.min(1, dt * 0.2);
}

// ---------------------------------------------------------------------------
// Main step
// ---------------------------------------------------------------------------

export function step(prev: SimState, config: Config, dt: number, topo: Topology = topology): SimState {
  const time = prev.time + dt;
  const failSafe = computeFailSafe(config);

  const turnout = stepTurnout(prev.turnout, {
    trains: prev.trains,
    topo,
    config,
    time,
    dt,
    locked: config.dispatcher.turnoutLocked,
  });

  // Crossing sensing from current train positions.
  const crossingBlk = topo.blocks[topo.crossingBlock];
  const crossingOffset = crossingBlk.crossingOffset ?? crossingBlk.length / 2;
  const beforeCrossing = topo.mainRoute[(topo.mainRoute.indexOf(topo.crossingBlock) + topo.mainRoute.length - 1) % topo.mainRoute.length];
  let approaching = false;
  let occupied = false;
  for (const t of prev.trains) {
    if (t.frontBlock === topo.crossingBlock && t.frontOffset < crossingOffset) {
      if (crossingOffset - t.frontOffset <= config.crossingApproachDist) approaching = true;
    } else if (t.frontBlock === beforeCrossing) {
      const dist = topo.blocks[beforeCrossing].length - t.frontOffset + crossingOffset;
      if (dist <= config.crossingApproachDist) approaching = true;
    }
    if (t.occupiedBlocks.includes(topo.crossingBlock)) {
      const frontInXing = t.frontBlock === topo.crossingBlock ? t.frontOffset : crossingBlk.length;
      const rearMost = t.occupiedBlocks[t.occupiedBlocks.length - 1];
      const rearInXing = rearMost === topo.crossingBlock ? Math.max(0, t.frontOffset - t.length) : 0;
      if (rearInXing <= crossingOffset && crossingOffset <= frontInXing) occupied = true;
    }
  }
  const crossing = stepCrossing(prev.crossing, { approaching, occupied }, config, dt);

  // Signals from sensed occupancy + dispatcher + fail-safe.
  const blocked = new Set<string>();
  for (const t of prev.trains) for (const b of t.occupiedBlocks) blocked.add(b);
  for (const b of config.dispatcher.outOfService) blocked.add(b);
  for (const b of config.dispatcher.forcedRed) blocked.add(b);
  const signals = computeSignals({ topo, blocked, turnout, config, failSafeGlobal: failSafe.global });
  for (const b of config.dispatcher.forcedRed) signals[b] = 'RED';

  // Move trains (clone first so collision checks see updated positions).
  const trains: TrainState[] = prev.trains.map((t) => ({ ...t, occupiedBlocks: [...t.occupiedBlocks] }));
  for (const train of trains) {
    train.length = config.trainLength;
    let block = topo.blocks[train.frontBlock];
    let nextId = nextBlockId(train, block, turnout);
    const remaining = block.length - train.frontOffset;
    const target = desiredSpeed(remaining, signals[nextId] ?? 'RED', topo.blocks[nextId].length, config);

    const motion = approachSpeed(train.speed, target, config, dt);
    train.speed = motion.speed;
    train.brakeOn = motion.brakeOn;

    let move = train.speed * dt;
    // Advance, crossing block boundaries while permitted and safe.
    let guard = 0;
    while (move > 0 && guard++ < 8) {
      const room = block.length - train.frontOffset;
      if (move < room) {
        train.frontOffset += move;
        move = 0;
        break;
      }
      // Reached the boundary; decide whether we may enter the next block.
      nextId = nextBlockId(train, block, turnout);
      const entryAspect = signals[nextId] ?? 'RED';
      const wouldCollide = isBlockedByOthers(nextId, trains, train.id);
      if (entryAspect === 'RED' || wouldCollide) {
        train.frontOffset = block.length; // hard stop at the protecting signal
        train.speed = 0;
        train.brakeOn = true;
        move = 0;
        break;
      }
      // Cross into the next block.
      move -= room;
      train.frontOffset = 0;
      if (block.id === topo.turnoutApproach) {
        train.routedVia = nextId === topo.tunnelBlock ? 'TUNNEL' : 'BYPASS';
      } else if (nextId === topo.mainRoute[(topo.mainRoute.indexOf(topo.bypassBlock) + 1) % topo.mainRoute.length]) {
        train.routedVia = null; // left the turnout area
      }
      train.frontBlock = nextId;
      train.occupiedBlocks.unshift(nextId);
      block = topo.blocks[nextId];
    }

    train.occupiedBlocks = recomputeOccupiedBlocks(train, topo);
    train.hasTunnelPermission = train.id === turnout.permittedTrainId;
    updateTelemetry(train, config, dt);
  }

  // Alarms.
  const alarms = [...failSafe.reasons];
  if (config.faults.turnoutFeedbackMissing) alarms.push('Turnout feedback missing — switch area RED');
  for (const b of config.dispatcher.forcedRed) alarms.push(`Signal ${b} forced RED (dispatcher)`);
  for (const b of config.dispatcher.outOfService) alarms.push(`Block ${b} out of service`);
  if (config.dispatcher.turnoutLocked) alarms.push('Turnout locked (dispatcher)');

  return {
    time,
    trains,
    signals,
    occupancy: buildOccupancyMap(trains, topo),
    crossing,
    turnout,
    alarms,
    failSafeActive: failSafe.global,
  };
}
