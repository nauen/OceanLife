import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {batchStaticWorld} from '../src/static-batches.js';
test('static batching merges compatible meshes, keeps cells and bakes transforms',()=>{
  const root=new THREE.Group(),mat=new THREE.MeshStandardMaterial(),shape=new THREE.BoxGeometry(1,1,1);
  const group=new THREE.Group();group.position.set(1,2,3);root.add(group);
  for(const x of [1,3,50]){const mesh=new THREE.Mesh(shape,mat);mesh.position.x=x;group.add(mesh);}
  assert.deepEqual(batchStaticWorld(root,24),{before:3,after:2});
  const first=root.children[0].children[0];first.geometry.computeBoundingBox();
  assert.equal(first.geometry.boundingBox.min.x,1.5);
  assert.equal(first.geometry.boundingBox.max.x,4.5);
  assert.equal(first.geometry.boundingBox.min.y,1.5);
});
