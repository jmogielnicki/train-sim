import type { Aspect, Config, Topology, TurnoutState } from './types';

export interface SignalInputs {
  topo: Topology;
  /** Blocks treated as obstacles for cascade: occupied + out-of-service + forced-red. */
  blocked: Set<string>;
  turnout: TurnoutState;
  config: Config;
  /** Global fail-safe forces every entry signal to RED. */
  failSafeGlobal: boolean;
}

const order: Record<Aspect, number> = { GREEN: 3, SLOW: 2, YELLOW: 1, RED: 0 };

/** The more restrictive of two aspects (lower is more restrictive). */
function restrict(a: Aspect, b: Aspect): Aspect {
  return order[a] <= order[b] ? a : b;
}

/**
 * Cascade aspect for entering block at index `idx` of the main route.
 *   distance 0 (block itself blocked)      -> RED
 *   distance 1 (next block blocked)         -> YELLOW
 *   2..cascadeDepth                         -> SLOW
 *   beyond cascadeDepth                     -> GREEN
 */
function cascadeAspect(idx: number, route: string[], blocked: Set<string>, depth: number): Aspect {
  const n = route.length;
  for (let k = 0; k <= depth; k++) {
    if (blocked.has(route[(idx + k) % n])) {
      if (k === 0) return 'RED';
      if (k === 1) return 'YELLOW';
      return 'SLOW';
    }
  }
  return 'GREEN';
}

/** Whether the turnout is committed to (or moving toward) the tunnel route. */
function turnoutHoldingTunnel(t: TurnoutState): boolean {
  return t.commanded === 'TUNNEL' && t.phase !== 'IDLE' && t.phase !== 'REVERTING';
}

export function computeSignals(input: SignalInputs): Record<string, Aspect> {
  const { topo, blocked, turnout, config, failSafeGlobal } = input;
  const route = topo.mainRoute;
  const signals: Record<string, Aspect> = {};

  // Base cascade for the normal (bypass) loop.
  for (let i = 0; i < route.length; i++) {
    signals[route[i]] = cascadeAspect(i, route, blocked, config.cascadeDepth);
  }

  // Turnout area never shows full GREEN (proceed slowly through the switch).
  for (const id of Object.keys(topo.blocks)) {
    if (topo.blocks[id].turnoutArea && signals[id] === 'GREEN') signals[id] = 'SLOW';
  }

  // Tunnel branch entry: RED unless the turnout is confirmed to the tunnel.
  const tunnelReady =
    turnout.position === 'TUNNEL' && turnout.feedbackConfirmed && turnout.permittedTrainId !== null;
  signals[topo.tunnelBlock] = tunnelReady ? 'SLOW' : 'RED';

  // Bypass entry: held RED while the turnout is thrown for a tunnel show
  // (tunnel train has priority; others wait).
  if (turnoutHoldingTunnel(turnout)) {
    signals[topo.bypassBlock] = 'RED';
  }

  // Fail-safe: missing turnout feedback locks the whole switch area to RED.
  if (config.faults.turnoutFeedbackMissing || (!turnout.feedbackConfirmed && turnout.position === 'MOVING')) {
    for (const id of Object.keys(topo.blocks)) {
      if (topo.blocks[id].turnoutArea) signals[id] = restrict(signals[id], 'RED');
    }
  }

  // Global fail-safe overrides everything.
  if (failSafeGlobal) {
    for (const id of Object.keys(signals)) signals[id] = 'RED';
  }

  return signals;
}
