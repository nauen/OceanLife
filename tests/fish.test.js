import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFish, animateFish } from '../src/fish.js';

test('procedural fish have valid triangulated bodies and articulated fins', () => {
  for (const predator of [false, true]) {
    const fish = createFish(0x66ccaa, 1, predator);
    const body = fish.children.find(child => child.isMesh && child.geometry.index);
    assert.ok(body);
    assert.ok(body.geometry.index.count > 500);
    assert.ok(fish.userData.tail.isGroup);
    assert.equal(fish.userData.pectorals.length, 2);
    const positions = body.geometry.attributes.position.array;
    assert.ok([...positions].every(Number.isFinite));
  }
});

test('swim animation moves the tail and preserves finite transforms', () => {
  const fish = createFish();
  animateFish(fish, .31, 4, .4);
  assert.ok(Math.abs(fish.userData.tail.rotation.y) > 0.01);
  assert.ok(Number.isFinite(fish.rotation.z));
});

test('fish models are independently articulated but reuse body geometry', () => {
  const a = createFish(0xabcdef);
  const b = createFish(0xabcdef);
  assert.notEqual(a, b);
  assert.equal(a.children[0].geometry, b.children[0].geometry);
  animateFish(a, .31, 3);
  assert.equal(b.userData.tail.rotation.y, 0);
});

test('fish size scales the entire model', () => {
  const fish = createFish(0xabcdef, 2.5);
  assert.equal(fish.scale.x, 2.5);
  assert.ok(fish.children.some(child => child instanceof THREE.Mesh));
});
