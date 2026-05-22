import type { Config } from './types';

/** Max speed (m/s) from which the train can still stop within `distance` m. */
export function safeStoppingSpeed(distance: number, braking: number): number {
  return Math.sqrt(2 * braking * Math.max(0, distance));
}

/**
 * Move current speed toward the desired speed using bounded acceleration /
 * braking. Returns the new speed and whether the brake is applied.
 */
export function approachSpeed(
  current: number,
  desired: number,
  config: Config,
  dt: number,
): { speed: number; brakeOn: boolean } {
  let speed = current;
  let brakeOn = false;
  if (speed < desired) {
    speed = Math.min(desired, speed + config.acceleration * dt);
  } else if (speed > desired) {
    speed = Math.max(desired, speed - config.braking * dt);
    brakeOn = true;
  }
  if (speed < 1e-3) speed = 0;
  return { speed, brakeOn };
}
