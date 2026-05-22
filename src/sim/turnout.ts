import type { Config, Topology, TrainState, TurnoutState } from './types';

export interface TurnoutInputs {
  trains: TrainState[];
  topo: Topology;
  config: Config;
  time: number;
  dt: number;
  /** Dispatcher lock prevents starting new tunnel shows. */
  locked: boolean;
}

const occupies = (t: TrainState, blockId: string) => t.occupiedBlocks.includes(blockId);

/**
 * Turnout + tunnel-permission state machine (pure reducer).
 *
 *   IDLE -> GRANTED (pick a train, command TUNNEL) -> SWITCHING/feedback ->
 *   LOCKED (train runs the tunnel) -> REVERTING (after rear clears) -> IDLE
 *
 * Missing turnout feedback (fault) prevents confirmation, so the route never
 * locks and the tunnel entry stays RED — fail-safe.
 */
export function stepTurnout(turnout: TurnoutState, input: TurnoutInputs): TurnoutState {
  const { trains, config, time, dt, locked } = input;
  const t: TurnoutState = { ...turnout };
  const feedbackOk = !config.faults.turnoutFeedbackMissing;

  switch (t.phase) {
    case 'IDLE': {
      t.position = 'BYPASS';
      t.commanded = 'BYPASS';
      t.feedbackConfirmed = feedbackOk;
      t.permittedTrainId = null;
      // Only start a show when the approach is clear, otherwise a non-tunnel
      // train stuck in the approach (waiting on the held bypass) would
      // deadlock the permitted train behind it.
      const approachClear = !trains.some((tr) => tr.occupiedBlocks.includes(input.topo.turnoutApproach));
      if (!locked && approachClear && time - t.lastShowEnd >= config.tunnelShowDuration) {
        const candidate = pickCandidate(trains, input.topo);
        if (candidate) {
          t.permittedTrainId = candidate.id;
          t.commanded = 'TUNNEL';
          t.position = 'MOVING';
          t.feedbackConfirmed = false;
          t.moveTimer = 0;
          t.phase = 'GRANTED';
        }
      }
      break;
    }

    case 'GRANTED': {
      // Physically throwing toward the tunnel; needs feedback to confirm.
      t.position = 'MOVING';
      t.moveTimer += dt;
      if (t.moveTimer >= config.turnoutMoveTime && feedbackOk) {
        t.position = 'TUNNEL';
        t.feedbackConfirmed = true;
        t.phase = 'LOCKED';
      }
      // If the permitted train vanished, abort back to bypass.
      if (!trains.some((tr) => tr.id === t.permittedTrainId)) {
        t.phase = 'REVERTING';
        t.commanded = 'BYPASS';
        t.position = 'MOVING';
        t.moveTimer = 0;
      }
      break;
    }

    case 'LOCKED': {
      t.position = 'TUNNEL';
      t.feedbackConfirmed = true;
      const train = trains.find((tr) => tr.id === t.permittedTrainId);
      // Revert once the permitted train has committed to the tunnel branch
      // and its rear has cleared the turnout approach (last wagon in tunnel).
      const cleared =
        !train ||
        (train.routedVia === 'TUNNEL' && !occupies(train, input.topo.turnoutApproach));
      if (cleared) {
        t.phase = 'REVERTING';
        t.commanded = 'BYPASS';
        t.position = 'MOVING';
        t.feedbackConfirmed = false;
        t.moveTimer = 0;
      }
      break;
    }

    case 'SWITCHING':
    case 'REVERTING': {
      t.position = 'MOVING';
      t.moveTimer += dt;
      if (t.moveTimer >= config.turnoutMoveTime && feedbackOk) {
        t.position = 'BYPASS';
        t.commanded = 'BYPASS';
        t.feedbackConfirmed = true;
        t.permittedTrainId = null;
        t.lastShowEnd = time;
        t.phase = 'IDLE';
      }
      break;
    }
  }

  return t;
}

/**
 * Choose a train to send through the tunnel: one approaching on the curve
 * before the turnout, closest to it, so there is time to throw the switch.
 */
function pickCandidate(trains: TrainState[], topo: Topology): TrainState | undefined {
  const beforeTurnout = topo.mainRoute[(topo.mainRoute.indexOf(topo.turnoutApproach) + topo.mainRoute.length - 1) % topo.mainRoute.length];
  const eligible = trains.filter((t) => t.frontBlock === beforeTurnout);
  if (!eligible.length) return undefined;
  return eligible.reduce((best, t) => (t.frontOffset > best.frontOffset ? t : best));
}
