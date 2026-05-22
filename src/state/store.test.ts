import { beforeEach, describe, expect, it } from 'vitest';
import { useSim } from './store';
import { defaultConfig } from '../sim/defaults';

beforeEach(() => {
  // Reset to a known config between tests.
  useSim.getState().setConfig({ ...defaultConfig });
  useSim.getState().setDispatcher({ forcedRed: [], outOfService: [], turnoutLocked: false });
  useSim.getState().setFault('emergencyStop', false);
  useSim.getState().reset();
});

describe('store wiring', () => {
  it('advances sim time and records history on stepOnce', () => {
    const t0 = useSim.getState().state.time;
    useSim.getState().stepOnce();
    expect(useSim.getState().state.time).toBeGreaterThan(t0);
    expect(useSim.getState().history.length).toBeGreaterThan(0);
  });

  it('re-lays out the fleet when train count changes', () => {
    useSim.getState().setConfig({ trainCount: 3 });
    expect(useSim.getState().state.trains).toHaveLength(3);
    useSim.getState().setConfig({ trainCount: 6 });
    expect(useSim.getState().state.trains).toHaveLength(6);
  });

  it('trips global fail-safe when emergency stop is set', () => {
    useSim.getState().setFault('emergencyStop', true);
    useSim.getState().stepOnce();
    const s = useSim.getState().state;
    expect(s.failSafeActive).toBe(true);
    expect(Object.values(s.signals).every((a) => a === 'RED')).toBe(true);
  });

  it('forces a dispatcher-selected signal to RED', () => {
    useSim.getState().setDispatcher({ forcedRed: ['B2'] });
    useSim.getState().stepOnce();
    expect(useSim.getState().state.signals.B2).toBe('RED');
  });
});
