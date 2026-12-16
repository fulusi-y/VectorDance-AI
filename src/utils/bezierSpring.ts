export interface SpringState {
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
}

/**
 * Lightweight 2D damped spring integrator for non-skeletal secondary motion
 * (hair, skirts, scarves, antennas) driven by character root & head acceleration.
 */
export function stepSecondarySpring(
  prev: SpringState,
  targetVelocityX: number,
  targetVelocityY: number,
  stiffness: number,
  damping: number,
  dt: number
): SpringState {
  const clampedDt = Math.min(0.05, Math.max(0.004, dt));
  const forceX = -stiffness * prev.offsetX - damping * prev.velocityX - targetVelocityX * 0.42;
  const forceY = -stiffness * prev.offsetY - damping * prev.velocityY - targetVelocityY * 0.35;

  const velocityX = prev.velocityX + forceX * clampedDt;
  const velocityY = prev.velocityY + forceY * clampedDt;

  const offsetX = Math.max(-36, Math.min(36, prev.offsetX + velocityX * clampedDt));
  const offsetY = Math.max(-24, Math.min(24, prev.offsetY + velocityY * clampedDt));

  return { offsetX, offsetY, velocityX, velocityY };
}
