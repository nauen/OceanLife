import * as THREE from 'three';
import './style.css';
import { batchStaticWorld } from './static-batches.js';
import { addReefDetail } from './reef-material.js';
import { DAY_SECONDS, MAX_POPULATION, makeLife, growth, stage, feed, kill, tickLife, canBreed, reproduce, tickEgg } from './lifecycle.js';
import { createFish, animateFish, disposeFish } from './fish.js';
import { schoolHeading, nearestPrey, desiredHeading, steerTowards } from './ecology.js';
import { currentAt, advect } from './currents.js';
import { SPECIES, speciesOf, swimSpeed, detects, canEat, nearestDetectedPrey, updateBreath } from './species.js';

const app=document.querySelector('#app');
app.innerHTML=`<div id="hud"><h1>EARTH: OCEAN LIFE</h1><div id="subtitle">THE LIVING REEF · PROTOTYPE</div><div id="stats"><div id="species">SPECIES · REEF FISH</div><div>ENERGY <span id="energyText">100%</span></div><div class="meter"><div id="energyBar" class="fill"></div></div><div>HUNGER <span id="hungerText">0%</span></div><div class="meter"><div id="hungerBar" class="fill"></div></div><div id="oxygen" hidden>OXYGEN <span id="oxygenText">100%</span><div class="meter"><div id="oxygenBar" class="fill"></div></div></div><div id="sense"></div><div id="age">AGE · 0 DAYS</div><div id="population">WILDLIFE · 0</div><div id="events"></div><div id="lifeStatus"></div></div></div><div id="notice">SUNLIT REEF<br><span id="depth">DEPTH 8.0 M</span><br><span id="time">DAY 1 · 08:00</span></div><div id="crosshair"></div><div id="info">W/S SWIM · A/D TURN · ↑/↓ DEPTH · SHIFT BURST<br>DRAG TO ORBIT · SCROLL TO ZOOM · SPACE PAUSE · R RESTART<br><span id="controlsExtra">FEED ON PLANKTON · E: MATE · Q: SENSE · C: CAMERA</span></div><div id="start"><div class="panel"><div style="letter-spacing:.4em;font-size:12px;color:#a6e9e9">BECOME PART OF THE OCEAN</div><h2>EARTH: OCEAN LIFE</h2><p>Choose a life in the reef. Each creature moves, senses and survives differently.</p><fieldset id="speciesChoices"><legend>Choose your species</legend><label><input type="radio" name="species" value="reef" checked><strong>Reef fish</strong><small>School · Feed on plankton</small></label><label><input type="radio" name="species" value="shark"><strong>Reef shark</strong><small>Hunt · Cruise continuously</small></label><label><input type="radio" name="species" value="dolphin"><strong>Dolphin</strong><small>Hunt · Echolocate · Breathe</small></label></fieldset><button id="begin">ENTER THE OCEAN</button><div id="hint">Procedural world · No external art assets · Desktop controls</div></div></div>`;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x073849);scene.fog=new THREE.FogExp2(0x073849,.017);
const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.05,420);camera.position.set(0,-5,9);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;app.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xa4dcf0,0x173b38,1.6));const sun=new THREE.DirectionalLight(0xdaf8ff,3.0);sun.position.set(-40,80,-30);scene.add(sun);
let seed=424242;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}function range(a,b){return a+(b-a)*rand()}
const mat=(color,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,side:THREE.DoubleSide});
const sand=mat(0x958a68),rockMat=mat(0x5d6052),kelpMat=mat(0x58683a),leafMat=mat(0x6f8747),coralMats=[0xc68a67,0xd1a775,0xa18491,0xba7b7e,0x8caa91,0xb6ac78].map(c=>mat(c));
const reefTime={value:0};addReefDetail(sand,reefTime,true);addReefDetail(rockMat,reefTime);addReefDetail(leafMat,reefTime);addReefDetail(kelpMat,reefTime);for(const material of coralMats)addReefDetail(material,reefTime);
function floorHeight(x,z){return -22+2.6*Math.sin(x*.038)*Math.cos(z*.045)+1.2*Math.sin(x*.11+z*.07)}
const geo=new THREE.PlaneGeometry(340,340,115,115);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,floorHeight(pos.getX(i),pos.getZ(i)));geo.computeVertexNormals();scene.add(new THREE.Mesh(geo,sand));
const surfaceGeo=new THREE.PlaneGeometry(450,450,75,75);surfaceGeo.rotateX(-Math.PI/2);
const surface=new THREE.Mesh(surfaceGeo,new THREE.ShaderMaterial({
  transparent:true,side:THREE.DoubleSide,depthWrite:false,uniforms:{uTime:{value:0}},
  vertexShader:`uniform float uTime;varying vec3 vWorld;
    void main(){vec3 p=position;p.y+=.21*sin(p.x*.22+uTime*.8)+.14*sin(p.z*.31-p.x*.18-uTime*.7)+.08*cos(p.z*.51+uTime*.4);vWorld=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform float uTime;varying vec3 vWorld;
    void main(){
      vec2 p=vWorld.xz;
      float a=sin(p.x*.31+sin(p.y*.38+uTime*.45)*1.6+uTime*.5);
      float b=sin(p.y*.43+sin(p.x*.29-uTime*.56)*1.3-uTime*.36);
      float c=sin(p.x*.9+p.y*.63+uTime*.8);
      float pattern=pow(clamp(1.0-abs(a+b+c*.24),0.0,1.0),5.0);
      vec3 viewDir=normalize(cameraPosition-vWorld);
      float grazing=pow(1.0-abs(viewDir.y),3.0);
      float fade=exp(-length(cameraPosition-vWorld)*.013);
      vec3 water=mix(vec3(.045,.29,.35),vec3(.20,.56,.63),pattern*.42+(.5+.5*a)*.12);
      water=mix(water,vec3(.025,.16,.22),grazing*.78);
      gl_FragColor=vec4(water,.76*fade+.12);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
surface.position.y=0;scene.add(surface);
function cylinder(a,b,r1,r2,material,segments=6){const delta=new THREE.Vector3().subVectors(b,a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,delta.length(),segments),material);mesh.position.copy(a).addScaledVector(delta,.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return mesh}
const world=new THREE.Group();scene.add(world);
function organicRock(radius,detail=2){
  const g=new THREE.IcosahedronGeometry(radius,detail),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/radius,y=p.getY(i)/radius,z=p.getZ(i)/radius;
    const k=1+.12*Math.sin(7*x+5*y)*Math.cos(6*z-3*y)+.06*Math.sin(16*y+7*z);
    p.setXYZ(i,x*radius*k,y*radius*k,z*radius*k);
  }
  g.computeVertexNormals();
  const normals=g.attributes.normal,shared=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join(':');
  for(let i=0;i<p.count;i++){
    const k=key(i),n=shared.get(k)??new THREE.Vector3();
    n.add(new THREE.Vector3().fromBufferAttribute(normals,i));shared.set(k,n);
  }
  for(const n of shared.values())n.normalize();
  for(let i=0;i<p.count;i++){const n=shared.get(key(i));normals.setXYZ(i,n.x,n.y,n.z);}
  return g;
}
function kelpBlade(length,width,phase){
  const vertices=[],uvs=[],indices=[],segments=18;
  for(let i=0;i<=segments;i++){
    const t=i/segments,span=Math.pow(Math.sin(Math.PI*t),.75)*width;
    for(let edge=0;edge<3;edge++){
      const u=edge/2,offset=(u-.5)*2;
      vertices.push(offset*span+Math.sin(t*5+phase)*t*.16,t*length,Math.sin(t*7+phase)*t*.22+Math.cos(offset*Math.PI/2)*span*.2);
      uvs.push(u,t);
    }
    if(i<segments)for(let j=0;j<2;j++){const a=i*3+j,b=a+3;indices.push(a,b,a+1,b,b+1,a+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
for(let i=0;i<260;i++){let x=range(-150,150),z=range(-150,150),y=floorHeight(x,z),size=range(.5,3.4);const rock=new THREE.Mesh(organicRock(size,1),rockMat);rock.position.set(x,y+size*.22,z);rock.scale.set(range(.7,1.5),range(.35,.8),range(.6,1.3));rock.rotation.set(range(0,1),range(0,6),range(0,1));world.add(rock)}
for(let i=0;i<450;i++){const x=range(-145,145),z=range(-145,145),y=floorHeight(x,z),height=range(.6,3.8),material=coralMats[Math.floor(rand()*coralMats.length)];const coral=new THREE.Group();coral.position.set(x,y,z);if(rand()<.55){const arms=Math.floor(range(4,9));for(let j=0;j<arms;j++){const a=j/arms*Math.PI*2+range(-.2,.2),end=new THREE.Vector3(Math.cos(a)*height*.32,height*range(.6,1.2),Math.sin(a)*height*.32);coral.add(cylinder(new THREE.Vector3(),end,.13*height,.035*height,material));if(rand()<.7)coral.add(cylinder(end,end.clone().add(new THREE.Vector3(Math.cos(a+.6)*.3,height*.28,Math.sin(a+.6)*.3)),.065*height,.012*height,material))}}else{const body=new THREE.Mesh(organicRock(height*.45,2),material);body.position.y=height*.36;body.scale.set(1,.45,1);coral.add(body)}world.add(coral)}
for(let i=0;i<175;i++){const x=range(-145,145),z=range(-145,145),y=floorHeight(x,z),h=range(3,12),group=new THREE.Group();group.position.set(x,y,z);const stem=cylinder(new THREE.Vector3(),new THREE.Vector3(0,h,0),.08,.025,kelpMat);group.add(stem);for(let j=0;j<7;j++){const level=(j+1)/8*h,angle=j*2.4;const blade=new THREE.Mesh(kelpBlade(range(1.0,2.8),range(.13,.25),angle),leafMat);blade.position.set(Math.cos(angle)*.10,level,Math.sin(angle)*.10);blade.rotation.set(Math.sin(angle)*.62,angle,Math.cos(angle)*.62);group.add(blade)}world.add(group)}
// Dense foreground bommies provide a sense of scale; open sand channels remain navigable.
for(let patch=0;patch<18;patch++){
  const cx=range(-37,37),cz=range(-40,16);
  for(let i=0;i<10;i++){
    const x=cx+range(-4,4),z=cz+range(-4,4),y=floorHeight(x,z),h=range(.35,2.4);
    const coral=new THREE.Group();coral.position.set(x,y,z);
    const material=coralMats[Math.floor(rand()*coralMats.length)];
    const base=new THREE.Mesh(organicRock(h*.57,2),material);
    base.scale.set(1,range(.5,.8),1);base.position.y=h*.3;coral.add(base);
    if(i%3!==0){
      for(let j=0;j<5;j++){
        const a=j*2.399+range(-.2,.2),end=new THREE.Vector3(Math.cos(a)*h*.4,h*range(.75,1.3),Math.sin(a)*h*.4);
        const mid=end.clone().multiplyScalar(.48);
        coral.add(cylinder(new THREE.Vector3(0,.1,0),mid,h*.13,h*.11,material,8));
        coral.add(cylinder(mid,end,h*.11,h*.025,material,8));
        const fork=end.clone().add(new THREE.Vector3(Math.cos(a+.9)*h*.25,h*.24,Math.sin(a+.9)*h*.25));
        coral.add(cylinder(mid.lerp(end,.6),fork,h*.07,h*.018,material,7));
      }
    }
    world.add(coral);
  }
}
const batchStats=batchStaticWorld(world);
console.info('Static reef batches',batchStats);
const shafts=new THREE.Group();scene.add(shafts);
const shaftMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`varying vec3 vNormal;varying vec3 vView;varying float vHeight;void main(){vNormal=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vView=-mv.xyz;vHeight=position.y;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec3 vNormal;varying vec3 vView;varying float vHeight;void main(){float facing=abs(dot(normalize(vNormal),normalize(vView)));float fade=smoothstep(-17.5,4.,vHeight)*(1.-smoothstep(12.,17.5,vHeight));gl_FragColor=vec4(.47,.80,.83,.035*facing*facing*fade);}`});
for(let i=0;i<22;i++){const m=new THREE.Mesh(new THREE.CylinderGeometry(range(2,5),range(5,12),35,16,1,true),shaftMat);m.position.set(range(-120,120),-12,range(-120,120));shafts.add(m);}
const particleCount=1300,pArr=new Float32Array(particleCount*3);for(let i=0;i<particleCount;i++){pArr[i*3]=range(-85,85);pArr[i*3+1]=range(-20,-1);pArr[i*3+2]=range(-85,85)}const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(pArr,3));const particles=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xa8eff3,size:.038,transparent:true,opacity:.36,depthWrite:false}));scene.add(particles);
const player={mesh:createFish(SPECIES.reef.color,1,'reef'),species:'reef',position:new THREE.Vector3(0,-8,0),heading:0,velocity:0,life:makeLife({age:.22,energy:90}),adultSize:SPECIES.reef.adultSize};
player.pos=player.position;
player.mesh.position.copy(player.position);
player.mesh.scale.setScalar(player.adultSize*growth(player.life));
scene.add(player.mesh);
const fish=[],plankton=[],eggs=[];
const events={births:0,hatches:0,deaths:0,predation:0,spawned:0};
const palette=[0x73cdd0,0xffb875,0x9de0ac,0x9e9ee4];
function spawnFish(species='reef',at=null,life=null){
  const traits=speciesOf(species),predator=traits.diet==='fish';
  const adultSize=traits.adultSize*range(.85,1.15);
  const mesh=createFish(predator?traits.color:palette[Math.floor(rand()*palette.length)],1,traits.id);
  const pos=at?at.clone():new THREE.Vector3(range(-65,65),-traits.preferredDepth+range(-3,3),range(-65,65));
  const f={mesh,pos,species:traits.id,heading:range(-Math.PI,Math.PI),speed:traits.cruise*range(.8,1.1),phase:range(0,6.28),predator,target:range(0,6.28),adultSize,life:life||makeLife({species:traits.id,age:range(.8,4)+traits.maturity*.45,energy:range(67,95),sex:rand()<.5?0:1})};
  mesh.position.copy(pos);mesh.scale.setScalar(adultSize*growth(f.life));
  scene.add(mesh);fish.push(f);return f;
}
// Reef schools start in small clusters rather than a uniform aquarium-wide scatter.
for(let i=0;i<6;i++)spawnFish('shark');
for(let i=0;i<4;i++)spawnFish('dolphin',new THREE.Vector3(18+range(-3,3),-4+range(-1,1),-13+range(-3,3)));
for(let school=0;school<9;school++){
  const center=school===0?new THREE.Vector3(0,-8,-6):new THREE.Vector3(range(-57,57),range(-13,-5),range(-57,57));
  for(let i=0;i<10;i++)spawnFish('reef',center.clone().add(new THREE.Vector3(range(-4,4),range(-1.5,1.5),range(-4,4))));
}
// A nearby adult pair ensures the initial world includes a reproductive opportunity.
fish[10].life=makeLife({age:2,sex:0,energy:95});
fish[11].life=makeLife({age:2,sex:1,energy:95});
fish[11].pos.copy(fish[10].pos).add(new THREE.Vector3(.5,0,.5));
const plankGeometry=new THREE.BufferGeometry();plankGeometry.setDrawRange(0,0);
const plankPositions=new Float32Array(420*3);
plankGeometry.setAttribute('position',new THREE.BufferAttribute(plankPositions,3).setUsage(THREE.DynamicDrawUsage));
const plankPoints=new THREE.Points(plankGeometry,new THREE.PointsMaterial({color:0xb8e6ce,size:.07,transparent:true,opacity:.72,depthWrite:false}));
plankPoints.frustumCulled=false;scene.add(plankPoints);
function spawnPlankton(){
  plankton.push({pos:new THREE.Vector3(range(-70,70),range(-18,-3),range(-70,70)),phase:range(0,6.28)});
}
function syncPlankton(){
  plankton.forEach((p,i)=>{
    plankPositions[i*3]=p.pos.x;plankPositions[i*3+1]=p.pos.y+Math.sin(elapsed*1.5+p.phase)*.18;plankPositions[i*3+2]=p.pos.z;
  });
  plankGeometry.setDrawRange(0,plankton.length);plankGeometry.attributes.position.needsUpdate=true;
}
for(let i=0;i<380;i++)spawnPlankton();
for(let i=0;i<25;i++){spawnPlankton();let p=plankton.at(-1);p.pos.set(range(-10,10),range(-10,-6),range(-12,10));}
const eggGeo=new THREE.SphereGeometry(.12,8,6),eggMat=new THREE.MeshStandardMaterial({color:0xc2ead0,roughness:.2,transparent:true,opacity:.8});
function layEgg(a,b){
  const egg=reproduce(a.life,b.life,fish.length+eggs.length+1,rand);
  if(!egg)return false;
  egg.pos=a.pos.clone().lerp(b.pos,.5);
  if(egg.mode==='live'){
    egg.parent=egg.carrier===a.life?a:b;
  }else{
    egg.mesh=new THREE.Mesh(eggGeo,eggMat);
    egg.mesh.position.copy(egg.pos);scene.add(egg.mesh);
  }
  eggs.push(egg);events.spawned++;return true;
}
function nearestFood(pos,radius,observer=null){
  let nearest=null,best=radius*radius;
  for(const p of plankton){if(observer&&!detects(observer,p))continue;const d=pos.distanceToSquared(p.pos);if(d<best){best=d;nearest=p;}}
  return nearest;
}
function eatFood(entity,food,radius){
  if(!food||entity.pos.distanceToSquared(food.pos)>radius*radius)return false;
  const index=plankton.indexOf(food);if(index<0)return false;
  plankton.splice(index,1);feed(entity.life,25);return true;
}
const keys=new Set();let breedRequested=false,senseRequested=false,firstPerson=false,senseTime=0;addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)breedRequested=true;if(e.code==='KeyQ'&&!e.repeat)senseRequested=true;if(e.code==='KeyC'&&!e.repeat&&running){firstPerson=!firstPerson;player.mesh.visible=!firstPerson;}if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Space'&&!e.repeat)paused=!paused;if(e.code==='KeyR')location.reload()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());let dragging=false,lastX=0,lastY=0,orbit=.72,pitch=.12,distance=SPECIES.reef.camera;renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;orbit+=(e.clientX-lastX)*.005;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-lastY)*.004,-.55,.9);lastX=e.clientX;lastY=e.clientY});renderer.domElement.addEventListener('wheel',e=>{distance=THREE.MathUtils.clamp(distance+e.deltaY*.012, speciesOf(player).camera*.55, speciesOf(player).camera*3.5)},{passive:true});
let running=false,paused=false,elapsed=0,last=performance.now(),frame=0;document.querySelector('#begin').onclick=()=>{
  const traits=speciesOf(document.querySelector('input[name="species"]:checked').value);
  scene.remove(player.mesh);disposeFish(player.mesh);
  player.mesh=createFish(traits.color,1,traits.id);player.species=traits.id;player.predator=traits.diet==='fish';
  player.life=makeLife({species:traits.id,age:.22,energy:90});player.adultSize=traits.adultSize;
  player.pos.set(0,-traits.preferredDepth,0);player.mesh.position.copy(player.pos);
  player.mesh.scale.setScalar(player.adultSize*growth(player.life));scene.add(player.mesh);
  distance=traits.camera*(.65+.35*growth(player.life));
  camera.position.set(player.pos.x-Math.sin(orbit)*distance*Math.cos(pitch),player.pos.y+distance*.21+distance*Math.sin(pitch),player.pos.z+Math.cos(orbit)*distance*Math.cos(pitch));
  document.querySelector('#species').textContent=traits.name.toUpperCase();
  document.querySelector('#oxygen').hidden=!traits.breathSeconds;
  document.querySelector('#controlsExtra').textContent=(traits.diet==='fish'?'HUNT FISH':'FEED ON PLANKTON')+' · E MATE · Q SENSE · C CAMERA'+(traits.breathSeconds?' · SURFACE TO BREATHE':'');
  keys.clear();breedRequested=false;senseRequested=false;document.querySelector('#start').remove();running=true;
};
const temp=new THREE.Vector3(),camTarget=new THREE.Vector3();
let ecosystemTimer=0,spawnCredit=0,spawnMessage='',messageTime=0;
function update(dt){
  elapsed+=dt;
  const traits=speciesOf(player);
  senseTime=Math.max(0,senseTime-dt);
  if(senseRequested){senseRequested=false;if(player.life.alive)senseTime=4;}
  const living=fish.filter(f=>f.life.alive);
  const allLiving=player.life.alive?[...living,player]:living;
  const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
  const turn=(keys.has('KeyA')?1:0)-(keys.has('KeyD')?1:0);
  const burst=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&player.life.energy>12;
  if(player.life.alive){
    player.heading+=turn*dt*traits.turn;
    player.velocity=swimSpeed(player.velocity,forward,burst,traits,growth(player.life),dt);
    const speed=player.velocity;
    tickLife(player.life,dt,burst?2.2:.45+Math.abs(speed)/traits.cruise*.55);
    const dy=(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0);
    player.pos.x+=Math.sin(player.heading)*speed*dt;
    player.pos.z-=Math.cos(player.heading)*speed*dt;
    player.pos.y+=dy*dt*traits.vertical;
    advect(player.pos,dt,elapsed,traits.current);
    player.pos.x=THREE.MathUtils.clamp(player.pos.x,-158,158);
    player.pos.z=THREE.MathUtils.clamp(player.pos.z,-158,158);
    player.pos.y=THREE.MathUtils.clamp(player.pos.y,floorHeight(player.pos.x,player.pos.z)+.6,traits.breathSeconds?-.36:-.8);
    updateBreath(player.life,-player.pos.y,dt);
    player.mesh.position.copy(player.pos);player.mesh.rotation.y=-player.heading;
    player.mesh.rotation.x=THREE.MathUtils.lerp(player.mesh.rotation.x,dy*.23,Math.min(1,dt*4));
    player.mesh.scale.setScalar(player.adultSize*growth(player.life));
    animateFish(player.mesh,elapsed,Math.abs(speed));
    if(player.life.alive&&traits.diet==='plankton')eatFood(player,nearestFood(player.pos,traits.bite),traits.bite);
    else if(player.life.alive&&traits.diet==='fish'&&player.life.energy<98){
      const prey=nearestDetectedPrey(player,living);
      const bite=traits.bite*(.5+.5*growth(player.life));
      if(prey&&player.pos.distanceToSquared(prey.pos)<bite*bite&&kill(prey.life,'predation')){feed(player.life,45);events.predation++;}
    }
    if(breedRequested){
      breedRequested=false;
      const mate=fish.find(f=>canBreed(player.life,f.life)&&f.pos.distanceToSquared(player.pos)<36);
      spawnMessage=mate&&layEgg(player,mate)?(traits.birth==='egg'?'Egg released · offspring developing':'Mating successful · offspring developing'): 'Need a mature, well-fed mate within 6 m';
      messageTime=5;
    }
  } else {
    player.mesh.visible=true;firstPerson=false;player.mesh.rotation.z=Math.PI/2;
    player.mesh.position.y=Math.max(floorHeight(player.pos.x,player.pos.z)+.4,player.mesh.position.y-dt*.3);
  }
  for(const p of plankton){
    advect(p.pos,dt,elapsed,1);
    p.pos.x+=Math.sin(elapsed*.2+p.phase)*dt*.12;
    p.pos.z+=Math.cos(elapsed*.13+p.phase)*dt*.10;
    // Periodic inflow/outflow avoids accumulating all plankton at the downstream wall.
    if(p.pos.x>78)p.pos.x=-78;else if(p.pos.x< -78)p.pos.x=78;
    if(p.pos.z>78)p.pos.z=-78;else if(p.pos.z< -78)p.pos.z=78;
    p.pos.y=THREE.MathUtils.clamp(p.pos.y,floorHeight(p.pos.x,p.pos.z)+.4,-1);

  }
  spawnCredit+=dt*4;
  while(spawnCredit>=1){spawnCredit--;if(plankton.length<420)spawnPlankton();}
  for(const f of living){
    if(!f.life.alive)continue;
    const t=speciesOf(f),hungry=f.life.energy<78;
    const predator=t.diet==='fish';
    const threats=allLiving.filter(o=>canEat(o,f)&&detects(f,o)&&f.pos.distanceToSquared(o.pos)<144);
    const prey=predator&&hungry?nearestDetectedPrey(f,allLiving):null;
    const food=!predator&&hungry&&!threats.length?nearestFood(f.pos,t.sense,f):null;
    const target=prey?.pos||(food&&detects(f,food)?food.pos:null);
    const peers=allLiving.filter(o=>o.life.alive&&(speciesOf(o).id===t.id||threats.includes(o)));
    let desired=f.target;
    if(t.id==='reef')desired=schoolHeading(f,peers,null);
    else if(t.school){
      // Pod cohesion without treating fellow dolphins as predators.
      const close=peers.filter(o=>o!==f&&f.pos.distanceToSquared(o.pos)<t.school*t.school);
      if(close.length){
        let x=0,z=0;
        for(const o of close){x+=o.pos.x-f.pos.x;z+=o.pos.z-f.pos.z;}
        if(Math.hypot(x,z)>6)desired=desiredHeading(x,z);
      }
    }
    const surfacing=t.breathSeconds&&f.life.oxygen<30;
    if(surfacing)f.breathing=true;
    if(f.breathing&&f.life.oxygen>=95)f.breathing=false;
    if(target&&!f.breathing&&Math.abs(f.pos.x)<105&&Math.abs(f.pos.z)<105)desired=desiredHeading(target.x-f.pos.x,target.z-f.pos.z);
    if(Math.abs(f.pos.x)>110||Math.abs(f.pos.z)>110){f.target=desiredHeading(-f.pos.x,-f.pos.z);desired=f.target;}
    else if(rand()<dt*.4)f.target+=range(-1.5,1.5);
    f.heading=steerTowards(f.heading,desired,dt*t.turn);
    const hunting=predator&&prey&&!f.breathing;
    const v=f.speed*(hunting?1.65:threats.length?1.5:1)*(.55+.45*growth(f.life));
    f.pos.x+=Math.sin(f.heading)*v*dt;f.pos.z-=Math.cos(f.heading)*v*dt;
    advect(f.pos,dt,elapsed,t.current);
    const preferred=f.breathing?-.36:target?.y??-t.preferredDepth+Math.sin(elapsed*.25+f.phase);
    const vertical=THREE.MathUtils.clamp((preferred-f.pos.y)*.65,-t.vertical,t.vertical);
    f.pos.y+=vertical*dt;
    f.pos.y=THREE.MathUtils.clamp(f.pos.y,floorHeight(f.pos.x,f.pos.z)+.6,t.breathSeconds?-.36:-.8);
    f.mesh.position.copy(f.pos);f.mesh.rotation.y=-f.heading;f.mesh.rotation.x=vertical*.07;
    f.mesh.scale.setScalar(f.adultSize*growth(f.life));animateFish(f.mesh,elapsed,v,f.phase);
    tickLife(f.life,dt,hunting?1.7:1);updateBreath(f.life,-f.pos.y,dt);
    if(!f.life.alive)continue;
    if(food&&target)eatFood(f,food,t.bite);
    const bite=t.bite*(.5+.5*growth(f.life));
    if(hunting&&f.pos.distanceToSquared(prey.pos)<bite*bite&&kill(prey.life,'predation')){feed(f.life,45);events.predation++;}
  }
  for(let i=fish.length-1;i>=0;i--){
    if(!fish[i].life.alive){scene.remove(fish[i].mesh);disposeFish(fish[i].mesh);fish.splice(i,1);events.deaths++;}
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
    if(egg.parent){
      if(!egg.parent.life.alive){eggs.splice(i,1);continue;}
      egg.pos.copy(egg.parent.pos);
    }else{
      advect(egg.pos,dt,elapsed,1.1);egg.pos.y=Math.max(floorHeight(egg.pos.x,egg.pos.z)+.5,egg.pos.y-dt*.04);egg.mesh.position.copy(egg.pos);
    }
    if(tickEgg(egg,dt)){
      if(egg.mesh){scene.remove(egg.mesh);events.hatches++;}
      eggs.splice(i,1);
      const position=egg.pos.clone().add(new THREE.Vector3(.35,-.2,.35));
      spawnFish(egg.species,position,makeLife({species:egg.species,sex:egg.sex,energy:82}));events.births++;
    }
  }
  syncPlankton();
  const dayPhase=(elapsed/DAY_SECONDS)%1,light=.55+.45*Math.max(0,Math.sin(dayPhase*Math.PI*2+.6));
  sun.intensity=3.0*light;scene.fog.density=.016+(.008*(1-light));
  reefTime.value=elapsed;surface.material.uniforms.uTime.value=elapsed;const drift=currentAt(player.pos.x,player.pos.y,player.pos.z,elapsed);particles.position.x=Math.sin(elapsed*.05)*5+drift.x*3;particles.position.z=Math.cos(elapsed*.04)*5+drift.z*3;
  messageTime=Math.max(0,messageTime-dt);
  if(frame++%8===0){
    const energy=Math.round(player.life.energy),hunger=100-energy;
    document.querySelector('#energyText').textContent=energy+'%';
    document.querySelector('#energyBar').style.width=energy+'%';
    document.querySelector('#hungerText').textContent=hunger+'%';
    document.querySelector('#hungerBar').style.width=hunger+'%';
    document.querySelector('#age').textContent=stage(player.life)+' · '+player.life.age.toFixed(1)+' DAYS';
    const count=id=>fish.filter(f=>f.species===id).length;
    document.querySelector('#population').textContent=count('reef')+' REEF FISH · '+count('shark')+' SHARKS · '+count('dolphin')+' DOLPHINS';
    document.querySelector('#oxygenText').textContent=Math.round(player.life.oxygen??100)+'%';
    document.querySelector('#oxygenBar').style.width=(player.life.oxygen??100)+'%';
    const sense=document.querySelector('#sense');
    if(senseTime>0&&player.life.alive){
      const food=traits.diet==='fish'?nearestDetectedPrey(player,living):nearestFood(player.pos,traits.sense,player);
      const detected=food&&detects(player,food);
      let bearing='';
      if(detected){
        const angle=desiredHeading(food.pos.x-player.pos.x,food.pos.z-player.pos.z)-player.heading;
        const deg=Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*180/Math.PI);
        bearing=' · '+Math.round(player.pos.distanceTo(food.pos))+' m · '+(Math.abs(deg)<=12?'ahead':Math.abs(deg)>155?'behind':Math.abs(deg)+'° '+(deg>0?'right':'left'));
      }
      sense.textContent=(traits.id==='dolphin'?'ECHOLOCATION':traits.id==='shark'?'PREY SENSE':'FOOD SENSE')+' · '+(detected?'Target'+bearing:'No food detected');
    }else sense.textContent='';
    document.querySelector('#events').textContent=events.hatches+' HATCHED · '+(events.births-events.hatches)+' LIVE BIRTHS · '+events.deaths+' DEATHS';
    document.querySelector('#lifeStatus').textContent=player.life.alive?(messageTime>0?spawnMessage:player.life.pregnant?'OFFSPRING DEVELOPING':traits.breathSeconds&&player.life.oxygen<30?'LOW OXYGEN · SURFACE NOW':''):'LIFE ENDED · '+player.life.cause.toUpperCase()+' · R TO RESTART';
    document.querySelector('#depth').textContent='DEPTH '+(-player.position.y).toFixed(1)+' M';
    const minutes=Math.floor((8*60+elapsed/DAY_SECONDS*1440)%1440);
    document.querySelector('#time').textContent='DAY '+(Math.floor(elapsed/DAY_SECONDS)+1)+' · '+String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  }
}
let accumulator=0;
const profiling=new URLSearchParams(location.search).has('profile');
function animate(now){
  requestAnimationFrame(animate);
  const dt=Math.max(0,Math.min((now-last)/1000,.2));last=now;
  if(running&&!paused){
    accumulator+=dt;
    while(accumulator>=1/30){update(1/30);accumulator-=1/30;}
  }else accumulator=0;
  if(firstPerson){
    camera.position.copy(player.pos).add(new THREE.Vector3(Math.sin(player.heading)*.16,.09,-Math.cos(player.heading)*.16));
    camera.position.y=Math.min(-.65,camera.position.y);
    camTarget.copy(camera.position).add(new THREE.Vector3(Math.sin(player.heading),-Math.sin(pitch)*.7,-Math.cos(player.heading)));
  }else{
    const a=player.heading+orbit;
    temp.set(player.pos.x-Math.sin(a)*distance*Math.cos(pitch),player.pos.y+distance*.21+distance*Math.sin(pitch),player.pos.z+Math.cos(a)*distance*Math.cos(pitch));
    temp.y=Math.min(-.65,Math.max(floorHeight(temp.x,temp.z)+.4,temp.y));
    camera.position.lerp(temp,1-Math.exp(-dt*5));camera.position.y=Math.min(-.65,camera.position.y);
    camTarget.copy(player.pos).add(new THREE.Vector3(0,.1,0));
  }
  camera.lookAt(camTarget);renderer.render(scene,camera);
  if(profiling)window.oceanProfile={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,points:renderer.info.render.points,agents:fish.length,simulationSeconds:elapsed};
}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
