import test from 'node:test';
import assert from 'node:assert/strict';
import { angleDifference, steerTowards, desiredHeading, schoolHeading, nearestPrey, updatePopulation } from '../src/ecology.js';

const fish = (x, z, heading = 0, predator = false) => ({
  pos: { x, z, distanceToSquared(other) { return (x-other.x)**2+(z-other.z)**2; } },
  heading, target: 0, predator
});

test('angles wrap across the -PI / PI boundary', () => {
  assert.ok(Math.abs(angleDifference(-Math.PI + .1, Math.PI - .1) - .2) < 1e-8);
});
test('steering respects maximum turn rate', () => {
  assert.equal(steerTowards(0, Math.PI, .2), .2);
  assert.equal(steerTowards(0, -1, .2), -.2);
});
test('heading zero points toward negative Z', () => {
  assert.equal(desiredHeading(0, -5), 0);
});
test('school fish avoid nearby predators', () => {
  const subject = fish(0, 0);
  const hunter = fish(0, -4, 0, true);
  const heading = schoolHeading(subject, [subject, hunter], null);
  assert.ok(Math.abs(heading) > 2, 'fish should flee toward positive Z');
});
test('predators choose nearest non-predator prey', () => {
  const hunter = fish(0, 0, 0, true);
  const far = fish(8, 0);
  const near = fish(2, 0);
  assert.equal(nearestPrey(hunter, [hunter, far, near]), near);
  assert.equal(nearestPrey(hunter, [hunter, far], 3), null);
});
test('population growth stays within carrying capacity', () => {
  assert.equal(updatePopulation(9, 10, 1, () => 0), true);
  assert.equal(updatePopulation(10, 10, 1, () => 0), false);
  assert.equal(updatePopulation(9, 10, .1, () => .5), false);
});
