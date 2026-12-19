import * as THREE from 'three';
import { speciesOf } from './species.js';

const geometryCache=new Map();
const eyeGeometry=new THREE.SphereGeometry(.055,16,12);
const irisGeometry=new THREE.SphereGeometry(.041,12,10);
const sphereGeometry=new THREE.SphereGeometry(1,16,12);
const profiles={
  reef:{length:1.05,width:.28,height:.49,back:.09},
  shark:{length:1.56,width:.32,height:.32,back:.09},
  dolphin:{length:1.66,width:.35,height:.37,back:.085}
};

function bodyGeometry(id){
  if(geometryCache.has(id))return geometryCache.get(id);
  const p=profiles[id],rings=40,sides=28,vertices=[],indices=[],colors=[];
  const top=new THREE.Color(id==='reef'?0x627d8b:0x536778),belly=new THREE.Color(id==='reef'?0xfff0cf:0xd9e1df);
  for(let i=0;i<=rings;i++){
    const t=i/rings,z=(t*2-1)*p.length;
    const envelope=Math.pow(Math.max(.001,Math.sin(Math.PI*t)),id==='reef'?.66:.83);
    const snout=id==='dolphin'? .36*Math.exp(-(((t-.085)/.09)**2)):0;
    const r=i===0?.008:Math.max(p.back, envelope*(1.16-.48*t)+snout);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2,y=Math.sin(a);
      vertices.push(Math.cos(a)*r*p.width,y*r*p.height,z);
      const c=belly.clone().lerp(top,THREE.MathUtils.smoothstep(y,-.48,.78));
      if(id==='reef'){
        const stripe=Math.exp(-(((t-.35)/.035)**2))+Math.exp(-(((t-.68)/.032)**2));
        c.multiplyScalar(1-.42*stripe);
      }
      colors.push(c.r,c.g,c.b);
    }
  }
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,b,a+1,b+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Weld the duplicated angular seam's normals for a smooth silhouette.
  const normals=geo.attributes.normal;
  for(let i=0;i<=rings;i++){
    const a=i*(sides+1),b=a+sides;
    const n=new THREE.Vector3().fromBufferAttribute(normals,a).add(new THREE.Vector3().fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z);
  }
  geometryCache.set(id,geo);return geo;
}

// Curved fin membrane, generated as a smooth swept outline in the local XY plane.
function membrane(points,material){
  const shape=new THREE.Shape();
  shape.moveTo(...points[0]);shape.quadraticCurveTo(...points[1],...points[2]);
  shape.quadraticCurveTo(...points[3],...points[4]);shape.quadraticCurveTo(...points[5],...points[0]);
  const geometry=new THREE.ShapeGeometry(shape,14);
  return new THREE.Mesh(geometry,material);
}
function ellipsoid(material,scale,position){
  const mesh=new THREE.Mesh(sphereGeometry,material);mesh.scale.set(...scale);mesh.position.set(...position);return mesh;
}

export function createFish(color=0x70cdd7,size=1,species=false){
  const {id}=speciesOf(species), p=profiles[id], root=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:id==='reef'?color:0xffffff,vertexColors:true,roughness:.48,metalness:0,side:THREE.DoubleSide});
  const finSkin=new THREE.MeshStandardMaterial({color:id==='reef'?color:0x697f89,roughness:.64,side:THREE.DoubleSide});
  const dark=new THREE.MeshStandardMaterial({color:0x172b32,roughness:.62});
  const eyeMaterial=new THREE.MeshStandardMaterial({color:0x03090d,roughness:.13});
  const irisMaterial=new THREE.MeshStandardMaterial({color:id==='reef'?0xa37e3c:0x56666b,roughness:.35});
  const body=new THREE.Mesh(bodyGeometry(id),skin);root.add(body);
  const tail=new THREE.Group();tail.position.z=p.length-.055;root.add(tail);
  const fluke=membrane([[0,0],[.25,.04],[.61,.39],[.56,.04],[.74,-.30],[.28,-.16]],finSkin);
  const second=fluke.clone();second.scale.y=-1;
  if(id==='shark'){fluke.scale.y=1.35;second.scale.y=-.83;}
  if(id==='dolphin'){
    // Explicit horizontal orientation: local x is aft (Z), local y is span (X).
    const matrix=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0));
    fluke.quaternion.setFromRotationMatrix(matrix);second.quaternion.copy(fluke.quaternion);
    fluke.scale.set(.85,1.8,1);second.scale.set(.85,-1.8,1);
  }else{
    fluke.rotation.y=-Math.PI/2;second.rotation.y=-Math.PI/2;
  }
  tail.add(fluke,second);
  const dorsal=membrane([[0,0],[.18,.16],[.27,id==='reef'?.35:.58],[.39,.38],[.72,-.03],[.32,-.05]],finSkin);
  dorsal.rotation.y=-Math.PI/2;dorsal.position.set(0,p.height*.8,-.25);root.add(dorsal);
  const pectorals=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(side*p.width*.82,-.075,-p.length*.22);
    const fin=membrane([[0,0],[.2,.22],[.55,.38],[.53,.1],[.8,-.1],[.35,-.1]],finSkin);
    // Rotate swept fins outwards, with a slight downward cant.
    const span=new THREE.Vector3(side,-.21,0).normalize();
    const aft=new THREE.Vector3(0,0,1);
    fin.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(aft,span,new THREE.Vector3().crossVectors(aft,span)));
    fin.scale.y=id==='reef'?.66:1.15;
    pivot.add(fin);root.add(pivot);pectorals.push(pivot);
    const eye=new THREE.Mesh(eyeGeometry,irisMaterial);
    const eyepos=[side*p.width*.76,.095,-p.length*(id==='dolphin'?.56:.66)];
    eye.position.set(...eyepos);eye.scale.set(1,id==='dolphin'?.85:1,1);root.add(eye);
    const pupil=new THREE.Mesh(irisGeometry,eyeMaterial);pupil.position.copy(eye.position);pupil.position.x+=side*.034;root.add(pupil);
    if(id==='shark'){
      for(let i=0;i<5;i++){
        const gill=ellipsoid(dark,[.018,.12,.018],[side*p.width*.92,-.025,-.43+i*.062]);
        gill.rotation.x=-.24;root.add(gill);
      }
    }
  }
  if(id==='dolphin'){
    // Rounded melon, beak, and recessed blowhole; all procedural geometry.
    root.add(ellipsoid(finSkin,[.21,.17,.27],[0,.032,-1.19]));
    root.add(ellipsoid(finSkin,[.105,.056,.25],[0,-.035,-1.56]));
    root.add(ellipsoid(dark,[.064,.014,.038],[0,.30,-.69]));
  }
  root.scale.setScalar(size);
  root.userData={tail,pectorals,species:id,swimPhase:0};
  return root;
}

export function animateFish(mesh,elapsed,speed=1,phase=0){
  const id=mesh.userData.species, dolphin=id==='dolphin';
  const frequency=(id==='reef'?5.0:id==='shark'?2.8:2.1)+Math.min(Math.abs(speed),9)*(id==='reef'?1.0:.52);
  const wave=elapsed*frequency+phase,amplitude=(dolphin?.24:.19)+Math.min(Math.abs(speed),8)*.026;
  const tail=mesh.userData.tail;
  tail.rotation.y=dolphin?0:Math.sin(wave)*amplitude;
  tail.rotation.x=dolphin?Math.sin(wave)*amplitude:0;
  mesh.userData.pectorals.forEach((f,i)=>{f.rotation.z=(i?1:-1)*Math.sin(wave*.55)*(id==='reef'?.24:.075);});
  mesh.rotation.z=Math.sin(wave*.5)*(id==='reef'?.035:.018);
}
export function disposeFish(mesh){
  const materials=new Set(),geometries=new Set();
  mesh.traverse(o=>{if(o.isMesh){materials.add(o.material);if(![...geometryCache.values(),eyeGeometry,irisGeometry,sphereGeometry].includes(o.geometry))geometries.add(o.geometry);}});
  materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());
}
