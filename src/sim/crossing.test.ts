import { describe, expect, it } from 'vitest';
import { stepCrossing } from './crossing';
import { defaultConfig } from './defaults';
import type { CrossingState } from './types';

const open: CrossingState = { phase: 'OPEN', timer: 0, bell: false, barrierPos: 0 };

function run(start: CrossingState, input: { approaching: boolean; occupied: boolean }, secs: number) {
  let cx = start;
  const dt = 0.1;
  for (let t = 0; t < secs; t += dt) cx = stepCrossing(cx, input, defaultConfig, dt);
  return cx;
}

describe('level crossing', () => {
  it('rings then closes barriers when a train approaches', () => {
    let cx = stepCrossing(open, { approaching: true, occupied: false }, defaultConfig, 0.1);
    expect(cx.phase).toBe('BELL');
    expect(cx.bell).toBe(true);
    cx = run(cx, { approaching: true, occupied: false }, 10);
    expect(cx.phase).toBe('CLOSED');
    expect(cx.barrierPos).toBe(1);
  });

  it('reopens once the train has cleared', () => {
    const closed = run(open, { approaching: true, occupied: true }, 10);
    expect(closed.phase).toBe('CLOSED');
    const reopened = run(closed, { approaching: false, occupied: false }, 6);
    expect(reopened.phase).toBe('OPEN');
    expect(reopened.barrierPos).toBe(0);
    expect(reopened.bell).toBe(false);
  });

  it('stays closed while a train still occupies the crossing', () => {
    const closed = run(open, { approaching: true, occupied: true }, 10);
    const still = run(closed, { approaching: false, occupied: true }, 6);
    expect(still.phase).toBe('CLOSED');
  });
});
