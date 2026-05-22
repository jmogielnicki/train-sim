import { describe, expect, it } from 'vitest';
import { createInitialState, step } from './engine';
import { defaultConfig } from './defaults';
import { detectCollision } from './occupancy';
import type { Config } from './types';

function runFor(config: Config, simSeconds: number, onStep?: (s: ReturnType<typeof step>) => void) {
  let state = createInitialState(config);
  const dt = 1 / 60;
  for (let t = 0; t < simSeconds; t += dt) {
    state = step(state, config, dt);
    onStep?.(state);
  }
  return state;
}

describe('engine integration', () => {
  it('never lets two trains share a block (no collisions) over a long run', () => {
    let collided = false;
    runFor({ ...defaultConfig, trainCount: 7 }, 120, (s) => {
      if (detectCollision(s)) collided = true;
    });
    expect(collided).toBe(false);
  });

  it('keeps trains moving (the fleet makes progress)', () => {
    const start = createInitialState(defaultConfig);
    const end = runFor(defaultConfig, 30);
    const moved = end.trains.some((t, i) => t.frontBlock !== start.trains[i].frontBlock);
    expect(moved).toBe(true);
  });

  it('keeps every train circulating (no deadlock or starvation)', () => {
    const config = { ...defaultConfig, trainCount: 6 };
    let state = createInitialState(config);
    const dt = 1 / 60;
    const transitions: Record<string, number> = {};
    let prevBlocks = Object.fromEntries(state.trains.map((t) => [t.id, t.frontBlock]));
    for (let t = 0; t < 180; t += dt) {
      state = step(state, config, dt);
      for (const tr of state.trains) {
        if (tr.frontBlock !== prevBlocks[tr.id]) transitions[tr.id] = (transitions[tr.id] ?? 0) + 1;
      }
      prevBlocks = Object.fromEntries(state.trains.map((tr) => [tr.id, tr.frontBlock]));
    }
    // 8 blocks per loop; every train should complete at least one full loop.
    for (const tr of state.trains) expect(transitions[tr.id] ?? 0).toBeGreaterThanOrEqual(8);
  });

  it('runs a tunnel show automatically', () => {
    let sawShow = false;
    runFor(defaultConfig, 120, (s) => {
      if (s.turnout.permittedTrainId !== null && s.turnout.position === 'TUNNEL') sawShow = true;
    });
    expect(sawShow).toBe(true);
  });

  it('brings all trains to a stop under emergency fail-safe', () => {
    const config: Config = { ...defaultConfig, faults: { ...defaultConfig.faults, emergencyStop: true } };
    const end = runFor(config, 20);
    expect(end.failSafeActive).toBe(true);
    for (const id of Object.keys(end.signals)) expect(end.signals[id]).toBe('RED');
    for (const t of end.trains) expect(t.speed).toBeLessThan(0.1);
  });
});
