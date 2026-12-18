// Deterministic, engine-independent steering helpers for the reef ecosystem.
export function angleDifference(target, current) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current));
}

export function steerTowards(current, target, maxTurn) {
  return current + Math.max(-maxTurn, Math.min(maxTurn, angleDifference(target, current)));
}

export function desiredHeading(dx, dz) {
  return Math.atan2(dx, -dz);
}

export function schoolHeading(self, neighbors, playerPosition, boundary = 110) {
  let separationX = 0, separationZ = 0;
  let alignmentX = 0, alignmentZ = 0;
  let cohesionX = 0, cohesionZ = 0;
  let count = 0;
  for (const other of neighbors) {
    if (other === self || other.predator) continue;
    const dx = other.pos.x - self.pos.x;
    const dz = other.pos.z - self.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 144 || d2 < 0.0001) continue;
    count++;
    cohesionX += dx;
    cohesionZ += dz;
    alignmentX += Math.sin(other.heading);
    alignmentZ -= Math.cos(other.heading);
    if (d2 < 16) {
      separationX -= dx / d2;
      separationZ -= dz / d2;
    }
  }
  let vx = Math.sin(self.target) * 0.45;
  let vz = -Math.cos(self.target) * 0.45;
  if (count) {
    vx += alignmentX / count * 1.15 + cohesionX / count * 0.055 + separationX * 4;
    vz += alignmentZ / count * 1.15 + cohesionZ / count * 0.055 + separationZ * 4;
  }
  for (const other of neighbors) {
    if (!other.predator) continue;
    const dx = self.pos.x - other.pos.x;
    const dz = self.pos.z - other.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 400 && d2 > 0.001) {
      vx += dx / d2 * 180;
      vz += dz / d2 * 180;
    }
  }
  if (Math.abs(self.pos.x) > boundary - 15) vx -= self.pos.x * 0.045;
  if (Math.abs(self.pos.z) > boundary - 15) vz -= self.pos.z * 0.045;
  if (playerPosition && self.pos.distanceToSquared(playerPosition) < 16) {
    vx += (self.pos.x - playerPosition.x) * 0.4;
    vz += (self.pos.z - playerPosition.z) * 0.4;
  }
  return desiredHeading(vx, vz);
}

export function nearestPrey(predator, fish, maxDistance = 35) {
  let closest = null;
  let best = maxDistance * maxDistance;
  for (const candidate of fish) {
    if (candidate.predator || candidate === predator) continue;
    const distance = predator.pos.distanceToSquared(candidate.pos);
    if (distance < best) {
      best = distance;
      closest = candidate;
    }
  }
  return closest;
}

export function updatePopulation(population, carryingCapacity, birthChance, random) {
  return population < carryingCapacity && random() < birthChance;
}
