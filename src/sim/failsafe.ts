import type { Config } from './types';

export interface FailSafeResult {
  global: boolean;
  reasons: string[];
}

/**
 * Fail-safe philosophy: when the system cannot be certain of train positions
 * or communications, everything goes RED. Only faults that compromise
 * system-wide certainty trip the global stop here; turnout-feedback loss is
 * handled regionally in computeSignals.
 */
export function computeFailSafe(config: Config): FailSafeResult {
  const f = config.faults;
  const reasons: string[] = [];
  if (f.emergencyStop) reasons.push('Dispatcher emergency stop');
  if (f.commsLoss) reasons.push('Communication loss');
  if (f.positionUnknown) reasons.push('Train position unknown');
  if (f.sensorFailure) reasons.push('Sensor failure');
  return { global: reasons.length > 0, reasons };
}
