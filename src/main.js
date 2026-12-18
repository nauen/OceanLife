import * as THREE from 'three';
import './style.css';
import { batchStaticWorld } from './static-batches.js';
import { addReefDetail } from './reef-material.js';
import { DAY_SECONDS, MAX_POPULATION, makeLife, growth, stage, feed, kill, tickLife, canBreed, reproduce, tickEgg } from './lifecycle.js';
import { createFish, animateFish } from './fish.js';
import { schoolHeading, nearestPrey, desiredHeading, steerTowards } from './ecology.js';
import { currentAt, advect } from './currents.js';

const app=document.querySelector('#app');
app.innerHTML=`<div id="hud"><h1>EARTH: OCEAN LIFE</h1><div id="subtitle">THE LIVING REEF · PROTOTYPE</div><div id="stats"><div id="species">SPECIES · REEF FISH</div><div>ENERGY <span id="energyText">100%</span></div><div class="meter"><div id="energyBar" class="fill"></div></div><div>HUNGER <span id="hungerText">0%</span></div><div class="meter"><div id="hungerBar" class="fill"></div></div><div id="age">AGE · 0 DAYS</div><div id="population">WILDLIFE · 0</div><div id="events"></div><div id="lifeStatus"></div></div></div><div id="notice">SUNLIT REEF<br><span id="depth">DEPTH 8.0 M</span><br><span id="time">DAY 1 · 08:00</span></div><div id="crosshair"></div><div id="info">W/S SWIM · A/D TURN · ↑/↓ DEPTH · SHIFT BURST<br>DRAG TO ORBIT · SCROLL TO ZOOM · SPACE PAUSE · R RESTART<br>FEED ON PLANKTON · E: SPAWN WITH A MATE · AVOID PREDATORS</div><div id="start"><div class="panel"><div style="letter-spacing:.4em;font-size:12px;color:#a6e9e9">BECOME PART OF THE OCEAN</div><h2>EARTH: OCEAN LIFE</h2><p>A living underwater world. Swim as a small reef fish, feed among coral gardens, and survive alongside schooling fish and hunting predators.</p><button id="begin">ENTER THE OCEAN</button><div id="hint">Procedural world · No external art assets · Desktop controls</div></div></div>`;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x062b3c);scene.fog=new THREE.FogExp2(0x063849,.017);
const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.05,420);camera.position.set(0,-5,9);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;app.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x80e4ff,0x042a31,2.1));const sun=new THREE.DirectionalLight(0xc9f9ff,3.3);sun.position.set(-40,80,-30);scene.add(sun);
let seed=424242;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}function range(a,b){return a+(b-a)*rand()}
const mat=(color,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,side:THREE.DoubleSide});
const sand=mat(0x958a68),rockMat=mat(0x3f554d),kelpMat=mat(0x3a9670),leafMat=mat(0x49b18a),coralMats=[0xf08c80,0xe6a66b,0x9b85b5,0xc96e9c,0x6baea5,0xcfc18d].map(c=>mat(c));
const reefTime={value:0};addReefDetail(sand,reefTime,true);addReefDetail(rockMat,reefTime);for(const material of coralMats)addReefDetail(material,reefTime);
function floorHeight(x,z){return -22+2.6*Math.sin(x*.038)*Math.cos(z*.045)+1.2*Math.sin(x*.11+z*.07)}
const geo=new THREE.PlaneGeometry(340,340,115,115);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,floorHeight(pos.getX(i),pos.getZ(i)));geo.computeVertexNormals();scene.add(new THREE.Mesh(geo,sand));
const surfaceGeo=new THREE.PlaneGeometry(450,450,75,75);surfaceGeo.rotateX(-Math.PI/2);
const surface=new THREE.Mesh(surfaceGeo,new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,uniforms:{uTime:{value:0}},vertexShader:`uniform float uTime;varying vec3 vWorld;void main(){vec3 p=position;p.y+=.36*sin(p.x*.11+uTime*.8)*cos(p.z*.13+uTime*.6);vWorld=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`varying vec3 vWorld;void main(){float wave=sin(vWorld.x*.18+vWorld.z*.11)*.5+.5;gl_FragColor=vec4(mix(vec3(.015,.26,.32),vec3(.11,.52,.57),wave),.42);}`}));
surface.position.y=0;scene.add(surface);
function cylinder(a,b,r1,r2,material,segments=6){const delta=new THREE.Vector3().subVectors(b,a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,delta.length(),segments),material);mesh.position.copy(a).addScaledVector(delta,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return mesh}
const world=new THREE.Group();scene.add(world);
for(let i=0;i<260;i++){let x=range(-150,150),z=range(-150,150),y=floorHeight(x,z),size=range(.5,3.4);const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(size,0),rockMat);rock.position.set(x,y+size*.22,z);rock.scale.set(range(.7,1.5),range(.35,.8),range(.6,1.3));rock.rotation.set(range(0,1),range(0,6),range(0,1));world.add(rock)}
for(let i=0;i<450;i++){const x=range(-145,145),z=range(-145,145),y=floorHeight(x,z),height=range(.6,3.8),material=coralMats[Math.floor(rand()*coralMats.length)];const coral=new THREE.Group();coral.position.set(x,y,z);if(rand()<.55){const arms=Math.floor(range(4,9));for(let j=0;j<arms;j++){const a=j/arms*Math.PI*2+range(-.2,.2),end=new THREE.Vector3(Math.cos(a)*height*.32,height*range(.6,1.2),Math.sin(a)*height*.32);coral.add(cylinder(new THREE.Vector3(),end,.13*height,.035*height,material));if(rand()<.7)coral.add(cylinder(end,end.clone().add(new THREE.Vector3(Math.cos(a+.6)*.3,height*.28,Math.sin(a+.6)*.3)),.065*height,.012*height,material))}}else{const body=new THREE.Mesh(new THREE.IcosahedronGeometry(height*.45,1),material);body.position.y=height*.36;body.scale.set(1,.45,1);coral.add(body)}world.add(coral)}
for(let i=0;i<175;i++){const x=range(-145,145),z=range(-145,145),y=floorHeight(x,z),h=range(3,12),group=new THREE.Group();group.position.set(x,y,z);const stem=cylinder(new THREE.Vector3(),new THREE.Vector3(0,h,0),.08,.025,kelpMat);group.add(stem);for(let j=0;j<7;j++){const level=(j+1)/8*h,angle=j*2.4;const blade=new THREE.Mesh(new THREE.SphereGeometry(1,5,5),leafMat);blade.position.set(Math.cos(angle)*.48,level,Math.sin(angle)*.48);blade.scale.set(.32,range(.8,1.8),.12);blade.rotation.z=Math.cos(angle)*.45;group.add(blade)}world.add(group)}
const batchStats=batchStaticWorld(world);
console.info('Static reef batches',batchStats);
const shafts=new THREE.Group();scene.add(shafts);const shaftMat=new THREE.MeshBasicMaterial({color:0x92e9e5,transparent:true,opacity:.025,depthWrite:false,side:THREE.DoubleSide});for(let i=0;i<22;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(range(2,5),range(5,12),35,8,1,true),shaftMat);m.position.set(range(-120,120),-12,range(-120,120));shafts.add(m)}
const particleCount=1300,pArr=new Float32Array(particleCount*3);for(let i=0;i<particleCount;i++){pArr[i*3]=range(-85,85);pArr[i*3+1]=range(-20,-1);pArr[i*3+2]=range(-85,85)}const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pArr,3));const particles=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xa8eff3,size:.038,transparent:true,opacity:.36,depthWrite:false}));scene.add(particles);
const player={mesh:createFish(0xffcb74,1),position:new THREE.Vector3(0,-8,0),heading:0,life:makeLife({age:.22,energy:90}),adultSize:1.05};
player.pos=player.position;
player.mesh.position.copy(player.position);
player.mesh.scale.setScalar(player.adultSize*growth(player.life));
scene.add(player.mesh);
const fish=[],plankton=[],eggs=[];
const events={births:0,deaths:0,predation:0,spawned:0};
const palette=[0x73cdd0,0xffb875,0x9de0ac,0x9e9ee4];
function spawnFish(predator=false,at=null,life=null){
  const adultSize=predator?range(2.4,3.7):range(.45,1.05);
  const mesh=createFish(predator?0x728f9d:palette[Math.floor(rand()*palette.length)],1,predator);
  const pos=at?at.clone():new THREE.Vector3(range(-65,65),range(-17,-5),range(-65,65));
  const f={mesh,pos,heading:range(-Math.PI,Math.PI),speed:predator?range(2.2,3.2):range(.8,1.9),phase:range(0,6.28),predator,target:range(0,6.28),adultSize,life:life||makeLife({predator,age:range(.8,4),energy:range(67,95),sex:rand()<.5?0:1})};
  mesh.position.copy(pos);mesh.scale.setScalar(adultSize*growth(f.life));
  scene.add(mesh);fish.push(f);return f;
}
for(let i=0;i<100;i++)spawnFish(i<7);
const plankMat=new THREE.MeshBasicMaterial({color:0xa3f8d7,transparent:true,opacity:.65,depthWrite:false});
const plankGeo=new THREE.IcosahedronGeometry(.055,1);
function spawnPlankton(){
  const m=new THREE.Mesh(plankGeo,plankMat),p={mesh:m,pos:new THREE.Vector3(range(-70,70),range(-18,-3),range(-70,70)),phase:range(0,6.28)};
  m.position.copy(p.pos);scene.add(m);plankton.push(p);
}
for(let i=0;i<380;i++)spawnPlankton();
for(let i=0;i<25;i++){spawnPlankton();let p=plankton.at(-1);p.pos.set(range(-10,10),range(-10,-6),range(-12,10));p.mesh.position.copy(p.pos);}
const eggGeo=new THREE.SphereGeometry(.12,8,6),eggMat=new THREE.MeshStandardMaterial({color:0xc2ead0,roughness:.2,transparent:true,opacity:.8});
function layEgg(a,b){
  const egg=reproduce(a.life,b.life,fish.length+eggs.length+1,rand);
  if(!egg)return false;
  egg.pos=a.pos.clone().lerp(b.pos,.5);
  egg.mesh=new THREE.Mesh(eggGeo,eggMat);
  egg.mesh.position.copy(egg.pos);scene.add(egg.mesh);eggs.push(egg);
  events.spawned++;return true;
}
function nearestFood(pos,radius){
  let nearest=null,best=radius*radius;
  for(const p of plankton){const d=pos.distanceToSquared(p.pos);if(d<best){best=d;nearest=p;}}
  return nearest;
}
function eatFood(entity,food,radius){
  if(!food||entity.pos.distanceToSquared(food.pos)>radius*radius)return false;
  const index=plankton.indexOf(food);if(index<0)return false;
  scene.remove(food.mesh);plankton.splice(index,1);feed(entity.life,25);return true;
}
const keys=new Set();let breedRequested=false;addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)breedRequested=true;if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Space'&&!e.repeat)paused=!paused;if(e.code==='KeyR')location.reload()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());let dragging=false,lastX=0,lastY=0,orbit=0.15,pitch=.09,distance=5;renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;orbit+=(e.clientX-lastX)*.005;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-lastY)*.004,-.55,.9);lastX=e.clientX;lastY=e.clientY});renderer.domElement.addEventListener('wheel',e=>{distance=THREE.MathUtils.clamp(distance+e.deltaY*.012,4,23)},{passive:true});
let running=false,paused=false,elapsed=0,last=performance.now(),frame=0;document.querySelector('#begin').onclick=()=>{document.querySelector('#start').remove();running=true};
const temp=new THREE.Vector3(),camTarget=new THREE.Vector3();
let ecosystemTimer=0,spawnCredit=0,spawnMessage='',messageTime=0;
function update(dt){
  elapsed+=dt;
  const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
  const turn=(keys.has('KeyA')?1:0)-(keys.has('KeyD')?1:0);
  const burst=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&player.life.energy>12;
  if(player.life.alive){
    tickLife(player.life,dt,burst?3:forward?1:.45);
    player.heading+=turn*dt*1.55;
    const speed=forward*(burst?8:4.2)*(.6+.4*growth(player.life));
    player.position.x+=Math.sin(player.heading)*speed*dt;
    player.position.z-=Math.cos(player.heading)*speed*dt;
    player.position.y+=((keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0))*dt*4.5;
    advect(player.position,dt,elapsed,0.65);
    player.position.x=THREE.MathUtils.clamp(player.position.x,-158,158);
    player.position.z=THREE.MathUtils.clamp(player.position.z,-158,158);
    player.position.y=THREE.MathUtils.clamp(player.position.y,floorHeight(player.position.x,player.position.z)+1.3,-1.2);
    player.mesh.position.copy(player.position);player.mesh.rotation.y=-player.heading;
    player.mesh.scale.setScalar(player.adultSize*growth(player.life));
    animateFish(player.mesh,elapsed,Math.abs(speed));
    eatFood(player,nearestFood(player.pos,1.5),1.5);
    if(breedRequested){
      breedRequested=false;
      const mate=fish.find(f=>!f.predator&&canBreed(player.life,f.life)&&f.pos.distanceToSquared(player.pos)<36);
      spawnMessage=mate&&layEgg(player,mate)?'Egg released · offspring developing': 'Need a mature, well-fed mate within 6 m';
      messageTime=5;
    }
  } else {
    player.mesh.rotation.z=Math.PI/2;
    player.mesh.position.y=Math.max(floorHeight(player.pos.x,player.pos.z)+.4,player.mesh.position.y-dt*.3);
  }
  for(const p of plankton){
    advect(p.pos,dt,elapsed,1);
    p.pos.x+=Math.sin(elapsed*.2+p.phase)*dt*.12;
    p.pos.z+=Math.cos(elapsed*.13+p.phase)*dt*.10;
    if(Math.abs(p.pos.x)>78||Math.abs(p.pos.z)>78){p.pos.x=THREE.MathUtils.clamp(p.pos.x,-78,78);p.pos.z=THREE.MathUtils.clamp(p.pos.z,-78,78);}
    p.mesh.position.copy(p.pos);p.mesh.position.y+=Math.sin(elapsed*1.5+p.phase)*.18;
  }
  spawnCredit+=dt*4;
  while(spawnCredit>=1){spawnCredit--;if(plankton.length<420)spawnPlankton();}
  const living=fish.filter(f=>f.life.alive);
  for(const f of living){
    if(!f.life.alive)continue;
    const hungry=f.life.energy<78;
    const prey=f.predator&&hungry?nearestPrey(f,living.filter(o=>o.life.alive)):null;
    const d=f.pos.distanceTo(player.position);
    const chasePlayer=f.predator&&hungry&&player.life.alive&&d<16&&(!prey||d<f.pos.distanceTo(prey.pos));
    const danger=!f.predator&&living.some(o=>o.predator&&o.life.alive&&o.pos.distanceToSquared(f.pos)<144);
    const food=!f.predator&&hungry&&!danger?nearestFood(f.pos,18):null;
    const target=chasePlayer?player.pos:prey?.pos||food?.pos;
    let desired=f.predator?f.target:schoolHeading(f,living,player.life.alive?player.pos:null);
    if(target&&Math.abs(f.pos.x)<105&&Math.abs(f.pos.z)<105)desired=desiredHeading(target.x-f.pos.x,target.z-f.pos.z);
    if(Math.abs(f.pos.x)>110||Math.abs(f.pos.z)>110){f.target=desiredHeading(-f.pos.x,-f.pos.z);desired=f.target;}
    else if(rand()<dt*.4)f.target+=range(-1.5,1.5);
    f.heading=steerTowards(f.heading,desired,dt*(f.predator?1.15:1.6));
    const hunting=f.predator&&(chasePlayer||prey);
    const v=f.speed*(hunting?1.7:1)*(.55+.45*growth(f.life));
    f.pos.x+=Math.sin(f.heading)*v*dt;f.pos.z-=Math.cos(f.heading)*v*dt;
    advect(f.pos,dt,elapsed,f.predator?0.45:0.8);
    f.pos.y+=target?THREE.MathUtils.clamp(target.y-f.pos.y,-v*.6,v*.6)*dt:Math.sin(elapsed*.6+f.phase)*dt*.16;
    f.pos.y=THREE.MathUtils.clamp(f.pos.y,floorHeight(f.pos.x,f.pos.z)+1.5,-2);
    f.mesh.position.copy(f.pos);f.mesh.rotation.y=-f.heading;
    f.mesh.scale.setScalar(f.adultSize*growth(f.life));animateFish(f.mesh,elapsed,v,f.phase);
    tickLife(f.life,dt,hunting?1.7:1);
    if(!f.life.alive)continue;
    if(food)eatFood(f,food,1.6);
    if(hunting&&chasePlayer&&f.pos.distanceToSquared(player.pos)<3.2&&kill(player.life,'predation')){feed(f.life,45);events.predation++;}
    else if(hunting&&!chasePlayer&&prey&&f.pos.distanceToSquared(prey.pos)<3.2&&kill(prey.life,'predation')){feed(f.life,45);events.predation++;}
  }
  for(let i=fish.length-1;i>=0;i--){
    if(!fish[i].life.alive){scene.remove(fish[i].mesh);const materials=new Set();fish[i].mesh.traverse(o=>{if(o.isMesh)materials.add(o.material);});for(const material of materials)material.dispose();fish.splice(i,1);events.deaths++;}
  }
  ecosystemTimer+=dt;
  if(ecosystemTimer>=1){
    ecosystemTimer-=1;
    for(const f of fish){
      if(fish.length+eggs.length>=MAX_POPULATION-1)break;
      if(f.life.energy<65||stage(f.life)!=='ADULT'||f.life.cooldown>0)continue;
      const mate=fish.find(o=>canBreed(f.life,o.life)&&f.pos.distanceToSquared(o.pos)<64);
      if(mate)layEgg(f,mate);
    }
  }
  for(let i=eggs.length-1;i>=0;i--){
    const egg=eggs[i];
    advect(egg.pos,dt,elapsed,1.1);egg.pos.y=Math.max(floorHeight(egg.pos.x,egg.pos.z)+.5,egg.pos.y-dt*.04);egg.mesh.position.copy(egg.pos);
    if(tickEgg(egg,dt)){
      scene.remove(egg.mesh);eggs.splice(i,1);
      spawnFish(egg.predator,egg.pos,makeLife({predator:egg.predator,sex:egg.sex,energy:82}));events.births++;
    }
  }
  const dayPhase=(elapsed/DAY_SECONDS)%1,light=.55+.45*Math.max(0,Math.sin(dayPhase*Math.PI*2+.6));
  sun.intensity=3.3*light;scene.fog.density=.016+(.008*(1-light));
  reefTime.value=elapsed;surface.material.uniforms.uTime.value=elapsed;const drift=currentAt(player.pos.x,player.pos.y,player.pos.z,elapsed);particles.position.x=Math.sin(elapsed*.05)*5+drift.x*3;particles.position.z=Math.cos(elapsed*.04)*5+drift.z*3;
  messageTime=Math.max(0,messageTime-dt);
  if(frame++%8===0){
    const energy=Math.round(player.life.energy),hunger=100-energy;
    document.querySelector('#energyText').textContent=energy+'%';
    document.querySelector('#energyBar').style.width=energy+'%';
    document.querySelector('#hungerText').textContent=hunger+'%';
    document.querySelector('#hungerBar').style.width=hunger+'%';
    document.querySelector('#age').textContent=stage(player.life)+' · '+player.life.age.toFixed(1)+' DAYS';
    document.querySelector('#population').textContent='WILDLIFE · '+fish.length+' FISH · '+eggs.length+' EGGS';
    document.querySelector('#events').textContent=events.births+' HATCHED · '+events.deaths+' DEATHS';
    document.querySelector('#lifeStatus').textContent=player.life.alive?(messageTime>0?spawnMessage:''):'LIFE ENDED · '+player.life.cause.toUpperCase()+' · R TO RESTART';
    document.querySelector('#depth').textContent='DEPTH '+(-player.position.y).toFixed(1)+' M';
    const minutes=Math.floor((8*60+elapsed/DAY_SECONDS*1440)%1440);
    document.querySelector('#time').textContent='DAY '+(Math.floor(elapsed/DAY_SECONDS)+1)+' · '+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  }
}
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(running&&!paused)update(dt);const a=player.heading+orbit;temp.set(player.position.x-Math.sin(a)*distance*Math.cos(pitch),player.position.y+0.9+distance*Math.sin(pitch),player.position.z+Math.cos(a)*distance*Math.cos(pitch));temp.y=Math.min(-.5,Math.max(floorHeight(temp.x,temp.z)+.5,temp.y));camera.position.lerp(temp,1-Math.exp(-dt*3.5));camTarget.copy(player.position).add(new THREE.Vector3(0,.15,0));camera.lookAt(camTarget);renderer.render(scene,camera)}requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
