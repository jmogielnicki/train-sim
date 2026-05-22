import type { Config } from './types';

export const defaultConfig: Config = {
  trainCount: 5,
  maxSpeed: 6,
  acceleration: 0.7,
  braking: 1.1,
  slowSpeed: 2,
  trainLength: 12,
  cascadeDepth: 3,
  crossingApproachDist: 25,
  bellDelay: 3,
  barrierCloseTime: 3,
  barrierOpenTime: 2.5,
  tunnelShowDuration: 25,
  turnoutMoveTime: 2,
  timeScale: 3,
  faults: {
    sensorFailure: false,
    commsLoss: false,
    turnoutFeedbackMissing: false,
    positionUnknown: false,
    emergencyStop: false,
  },
  dispatcher: {
    forcedRed: [],
    turnoutLocked: false,
    outOfService: [],
  },
};
