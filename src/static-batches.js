import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake only static meshes. Spatial cells retain useful frustum culling,
// while material groups reduce thousands of individual draw submissions.
export function batchStaticWorld(world, cellSize=24) {
  world.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(world.matrixWorld).invert();
  const buckets = new Map(), sources = [];
  world.traverse(mesh=>{
    if(!mesh.isMesh||Array.isArray(mesh.material))return;
    const transform=new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
    const center=new THREE.Vector3().setFromMatrixPosition(transform);
    const cellX=Math.floor(center.x/cellSize),cellZ=Math.floor(center.z/cellSize);
    const key=`${cellX}:${cellZ}:${mesh.material.uuid}`;
    let bucket=buckets.get(key);
    if(!bucket){bucket={material:mesh.material,geometries:[]};buckets.set(key,bucket);}
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.applyMatrix4(transform);
    bucket.geometries.push(geometry);sources.push(mesh);
  });
  const result=new THREE.Group();
  for(const bucket of buckets.values()){
    const geometry=mergeGeometries(bucket.geometries,false);
    if(!geometry)throw new Error('Static mesh attributes do not match');
    geometry.computeBoundingSphere();
    result.add(new THREE.Mesh(geometry,bucket.material));
    for(const g of bucket.geometries)g.dispose();
  }
  world.clear();
  world.add(result);
  for(const geometry of new Set(sources.map(mesh=>mesh.geometry)))geometry.dispose();
  return {before:sources.length,after:result.children.length};
}
