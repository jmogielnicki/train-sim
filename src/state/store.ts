import { create } from 'zustand';
import { createInitialState, step } from '../sim/engine';
import { defaultConfig } from '../sim/defaults';
import type { Config, DispatcherCommands, Faults, SimState } from '../sim/types';

const FIXED_DT = 1 / 60; // sim seconds per logic step
const MAX_FRAME = 0.1; // clamp real frame time to avoid spiral of death

interface Store {
  config: Config;
  state: SimState;
  running: boolean;
  /** Rolling speed history per train id, for telemetry charts. */
  history: { t: number; [trainId: string]: number }[];

  play: () => void;
  pause: () => void;
  reset: () => void;
  stepOnce: () => void;

  setConfig: (patch: Partial<Config>) => void;
  setFault: (key: keyof Faults, value: boolean) => void;
  setDispatcher: (patch: Partial<DispatcherCommands>) => void;
}

let rafId: number | null = null;
let lastTs = 0;
let accumulator = 0;

function recordHistory(state: SimState, history: Store['history']): Store['history'] {
  const point: { t: number; [k: string]: number } = { t: Math.round(state.time * 10) / 10 };
  for (const tr of state.trains) point[tr.id] = Math.round(tr.speed * 100) / 100;
  const next = [...history, point];
  return next.length > 240 ? next.slice(next.length - 240) : next;
}

export const useSim = create<Store>((set, get) => {
  const loop = (ts: number) => {
    if (!get().running) {
      rafId = null;
      return;
    }
    const real = Math.min(MAX_FRAME, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    const { config } = get();
    accumulator += real * config.timeScale;

    let state = get().state;
    let stepped = false;
    while (accumulator >= FIXED_DT) {
      state = step(state, get().config, FIXED_DT);
      accumulator -= FIXED_DT;
      stepped = true;
    }
    if (stepped) {
      set((s) => ({ state, history: recordHistory(state, s.history) }));
    }
    rafId = requestAnimationFrame(loop);
  };

  const start = () => {
    if (rafId !== null) return;
    lastTs = performance.now();
    accumulator = 0;
    rafId = requestAnimationFrame(loop);
  };

  return {
    config: defaultConfig,
    state: createInitialState(defaultConfig),
    running: false,
    history: [],

    play: () => {
      set({ running: true });
      start();
    },
    pause: () => {
      set({ running: false });
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    reset: () => {
      const { config } = get();
      set({ state: createInitialState(config), history: [] });
    },
    stepOnce: () => {
      const next = step(get().state, get().config, FIXED_DT);
      set((s) => ({ state: next, history: recordHistory(next, s.history) }));
    },

    setConfig: (patch) => {
      const prev = get().config;
      const config = { ...prev, ...patch };
      // Changing the fleet size re-lays out the trains.
      if (patch.trainCount !== undefined && patch.trainCount !== prev.trainCount) {
        set({ config, state: createInitialState(config), history: [] });
      } else {
        set({ config });
      }
    },
    setFault: (key, value) => {
      set((s) => ({ config: { ...s.config, faults: { ...s.config.faults, [key]: value } } }));
    },
    setDispatcher: (patch) => {
      set((s) => ({ config: { ...s.config, dispatcher: { ...s.config.dispatcher, ...patch } } }));
    },
  };
});
