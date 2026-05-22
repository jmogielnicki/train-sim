import { describe, expect, it } from 'vitest';
import { stepTurnout } from './turnout';
import { topology } from './topology';
import { defaultConfig } from './defaults';
import type { TrainState, TurnoutState } from './types';

function train(over: Partial<TrainState> = {}): TrainState {
  return {
    id: 'T1',
    label: 'T1',
    color: '#000',
    frontBlock: 'RC',
    frontOffset: 40,
    speed: 2,
    length: 12,
    occupiedBlocks: ['RC'],
    brakeOn: false,
    battery: 90,
    temperature: 28,
    hasTunnelPermission: false,
    routedVia: null,
    ...over,
  };
}

const idle: TurnoutState = {
  phase: 'IDLE',
  position: 'BYPASS',
  commanded: 'BYPASS',
  feedbackConfirmed: true,
  moveTimer: 0,
  permittedTrainId: null,
  lastShowEnd: -1e9,
};

function advance(t: TurnoutState, trains: TrainState[], secs: number, config = defaultConfig) {
  let s = t;
  let time = 100;
  const dt = 0.1;
  for (let i = 0; i < secs / dt; i++) {
    time += dt;
    s = stepTurnout(s, { trains, topo: topology, config, time, dt, locked: false });
  }
  return s;
}

describe('turnout + tunnel permission', () => {
  it('grants permission to an approaching train and confirms feedback', () => {
    const trains = [train()];
    const granted = stepTurnout(idle, { trains, topo: topology, config: defaultConfig, time: 100, dt: 0.1, locked: false });
    expect(granted.phase).toBe('GRANTED');
    expect(granted.permittedTrainId).toBe('T1');
    expect(granted.commanded).toBe('TUNNEL');

    const locked = advance(granted, trains, defaultConfig.turnoutMoveTime + 0.5);
    expect(locked.phase).toBe('LOCKED');
    expect(locked.position).toBe('TUNNEL');
    expect(locked.feedbackConfirmed).toBe(true);
  });

  it('reverts after the permitted train clears the turnout', () => {
    const trains = [train()];
    let s = advance(idle, trains, defaultConfig.turnoutMoveTime + 0.5);
    expect(s.phase).toBe('LOCKED');
    // Train has now run into the tunnel and cleared the approach.
    trains[0].routedVia = 'TUNNEL';
    trains[0].frontBlock = 'TOP_EXIT';
    trains[0].occupiedBlocks = ['TOP_EXIT', 'TUNNEL'];
    s = advance(s, trains, defaultConfig.turnoutMoveTime + 0.5);
    expect(s.phase).toBe('IDLE');
    expect(s.position).toBe('BYPASS');
    expect(s.permittedTrainId).toBeNull();
  });

  it('never confirms (route stays unlocked) when feedback is missing', () => {
    const trains = [train()];
    const config = { ...defaultConfig, faults: { ...defaultConfig.faults, turnoutFeedbackMissing: true } };
    const granted = stepTurnout(idle, { trains, topo: topology, config, time: 100, dt: 0.1, locked: false });
    const after = advance(granted, trains, config.turnoutMoveTime + 2, config);
    expect(after.feedbackConfirmed).toBe(false);
    expect(after.phase).not.toBe('LOCKED');
  });

  it('does not start a show while locked by the dispatcher', () => {
    const trains = [train()];
    const s = stepTurnout(idle, { trains, topo: topology, config: defaultConfig, time: 100, dt: 0.1, locked: true });
    expect(s.phase).toBe('IDLE');
    expect(s.permittedTrainId).toBeNull();
  });
});
