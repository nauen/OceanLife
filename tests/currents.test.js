import test from 'node:test';
import assert from 'node:assert/strict';
import { currentAt, advect } from '../src/currents.js';

test('current field is deterministic and finite across depths', () => {
  for (const y of [-1, -8, -80, -1000]) {
    const a = currentAt(17, y, -21, 33);
    assert.deepEqual(a, currentAt(17, y, -21, 33));
    assert.ok(Object.values(a).every(Number.isFinite));
  }
});

test('horizontal current weakens with depth', () => {
  const shallow = currentAt(5, -2, 9, 10);
  const deep = currentAt(5, -100, 9, 10);
  assert.ok(Math.hypot(shallow.x, shallow.z) > Math.hypot(deep.x, deep.z));
});

test('advection is stable and respects zero timestep and influence', () => {
  const p = { x: 0, y: -8, z: 0 };
  assert.equal(advect(p, 0, 0), p);
  assert.deepEqual(p, { x: 0, y: -8, z: 0 });
  advect(p, 1, 0, 0);
  assert.deepEqual(p, { x: 0, y: -8, z: 0 });
  advect(p, 1, 0);
  assert.ok(Math.hypot(p.x, p.z) > 0.01);
});

test('horizontal flow is approximately divergence-free', () => {
  const h = 0.001, x = 12, y = -8, z = -7, t = 19;
  const dudx = (currentAt(x+h,y,z,t).x-currentAt(x-h,y,z,t).x)/(2*h);
  const dwdz = (currentAt(x,y,z+h,t).z-currentAt(x,y,z-h,t).z)/(2*h);
  assert.ok(Math.abs(dudx+dwdz)<1e-6);
});
