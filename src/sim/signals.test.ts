import { describe, expect, it } from 'vitest';
import { computeSignals } from './signals';
import { topology } from './topology';
import { defaultConfig } from './defaults';
import type { TurnoutState } from './types';

const idleTurnout: TurnoutState = {
  phase: 'IDLE',
  position: 'BYPASS',
  commanded: 'BYPASS',
  feedbackConfirmed: true,
  moveTimer: 0,
  permittedTrainId: null,
  lastShowEnd: -1e9,
};

describe('cascade signal logic', () => {
  it('shows RED at an occupied block and cascades upstream', () => {
    const signals = computeSignals({
      topo: topology,
      blocked: new Set(['XING']),
      turnout: idleTurnout,
      config: defaultConfig,
      failSafeGlobal: false,
    });
    expect(signals.XING).toBe('RED'); // occupied block
    expect(signals.B2).toBe('YELLOW'); // one block before
    expect(signals.STN).toBe('SLOW'); // two blocks before
    expect(signals.TOP_EXIT).toBe('GREEN'); // beyond cascade depth
  });

  it('never shows full GREEN through the turnout area', () => {
    const signals = computeSignals({
      topo: topology,
      blocked: new Set(),
      turnout: idleTurnout,
      config: defaultConfig,
      failSafeGlobal: false,
    });
    expect(signals.TOP_APPROACH).toBe('SLOW');
    expect(signals.BYPASS).toBe('SLOW');
  });

  it('holds the bypass RED and opens the tunnel when the switch is thrown', () => {
    const turnout: TurnoutState = {
      ...idleTurnout,
      phase: 'LOCKED',
      position: 'TUNNEL',
      commanded: 'TUNNEL',
      permittedTrainId: 'T1',
    };
    const signals = computeSignals({
      topo: topology,
      blocked: new Set(),
      turnout,
      config: defaultConfig,
      failSafeGlobal: false,
    });
    expect(signals.BYPASS).toBe('RED');
    expect(signals.TUNNEL).toBe('SLOW');
  });

  it('forces every signal RED under global fail-safe', () => {
    const signals = computeSignals({
      topo: topology,
      blocked: new Set(),
      turnout: idleTurnout,
      config: defaultConfig,
      failSafeGlobal: true,
    });
    for (const id of Object.keys(signals)) expect(signals[id]).toBe('RED');
  });

  it('locks the switch area RED when turnout feedback is missing', () => {
    const config = { ...defaultConfig, faults: { ...defaultConfig.faults, turnoutFeedbackMissing: true } };
    const signals = computeSignals({
      topo: topology,
      blocked: new Set(),
      turnout: idleTurnout,
      config,
      failSafeGlobal: false,
    });
    expect(signals.TOP_APPROACH).toBe('RED');
    expect(signals.BYPASS).toBe('RED');
    expect(signals.TUNNEL).toBe('RED');
  });
});
