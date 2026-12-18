// Smooth, deterministic Eulerian flow field. Coordinates are metres, time is seconds.
// The field is divergence-free in the horizontal plane: u = d(psi)/dz, w = -d(psi)/dx.
export function currentAt(x, y, z, time = 0) {
  const depth = Math.max(0, -y);
  const attenuation = Math.exp(-depth / 38);
  const a = x * 0.018 + time * 0.025;
  const b = z * 0.021 - time * 0.019;
  const c = x * 0.043 + z * 0.037 + time * 0.012;
  const u = attenuation * (0.32 + 0.24 * Math.cos(b) + 0.11 * Math.cos(c));
  const w = attenuation * (-0.19 * Math.cos(a) - (0.11 * 0.043 / 0.037) * Math.cos(c));
  // Gentle vertical motion, intentionally not a full 3D incompressible fluid solver.
  const v = 0.018 * Math.sin(x * 0.032 + time * 0.017) * Math.cos(z * 0.029) * attenuation;
  return { x: u, y: v, z: w };
}

export function advect(position, dt, time, influence = 1) {
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(influence)) return position;
  // Midpoint integration reduces error for large simulation steps.
  const first = currentAt(position.x, position.y, position.z, time);
  const middle = currentAt(
    position.x + first.x * dt * influence * 0.5,
    position.y + first.y * dt * influence * 0.5,
    position.z + first.z * dt * influence * 0.5,
    time + dt * 0.5
  );
  position.x += middle.x * dt * influence;
  position.y += middle.y * dt * influence;
  position.z += middle.z * dt * influence;
  return position;
}
