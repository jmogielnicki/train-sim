import type { Config, CrossingState } from './types';

export interface CrossingInputs {
  /** A train is within the approach distance and heading at the crossing. */
  approaching: boolean;
  /** A train body currently covers the crossing point. */
  occupied: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Level-crossing state machine (pure reducer):
 *   OPEN -> bell -> (3s) closing -> closed -> opening -> OPEN
 * Stays CLOSED while a train occupies or is still approaching (covers the
 * "another train reservation" case for the single-direction loop).
 */
export function stepCrossing(
  cx: CrossingState,
  input: CrossingInputs,
  config: Config,
  dt: number,
): CrossingState {
  const demand = input.approaching || input.occupied;
  const s: CrossingState = { ...cx };

  switch (s.phase) {
    case 'OPEN':
      s.bell = false;
      s.barrierPos = 0;
      if (demand) {
        s.phase = 'BELL';
        s.timer = 0;
        s.bell = true;
      }
      break;

    case 'BELL':
      s.bell = true;
      s.barrierPos = 0;
      if (!demand) {
        s.phase = 'OPEN';
        s.bell = false;
        break;
      }
      s.timer += dt;
      if (s.timer >= config.bellDelay) {
        s.phase = 'CLOSING';
        s.timer = 0;
      }
      break;

    case 'CLOSING':
      s.bell = true;
      s.barrierPos = clamp01(s.barrierPos + dt / Math.max(0.01, config.barrierCloseTime));
      if (s.barrierPos >= 1) {
        s.barrierPos = 1;
        s.phase = 'CLOSED';
      }
      break;

    case 'CLOSED':
      s.bell = true;
      s.barrierPos = 1;
      if (!demand) {
        s.phase = 'OPENING';
        s.timer = 0;
      }
      break;

    case 'OPENING':
      s.bell = false;
      if (demand) {
        // A new train arrived while opening: re-close.
        s.phase = 'CLOSED';
        s.barrierPos = 1;
        s.bell = true;
        break;
      }
      s.barrierPos = clamp01(s.barrierPos - dt / Math.max(0.01, config.barrierOpenTime));
      if (s.barrierPos <= 0) {
        s.barrierPos = 0;
        s.phase = 'OPEN';
      }
      break;
  }

  return s;
}
