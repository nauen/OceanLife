import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, speciesOf, swimSpeed, detects, canEat, nearestDetectedPrey, updateBreath } from '../src/species.js';
import { makeLife, canBreed, reproduce, tickEgg } from '../src/lifecycle.js';
import { createFish, animateFish } from '../src/fish.js';

const entity=(species,x=0,y=-5,z=0)=>({species,life:makeLife({species}),pos:{x,y,z},heading:0});

test('three species have distinct diet and locomotion profiles',()=>{
  assert.equal(speciesOf('reef').diet,'plankton');
  assert.equal(canEat(entity('reef'),entity('shark')),false);
  assert.equal(canEat(entity('shark'),entity('reef')),true);
  assert.equal(canEat(entity('dolphin'),entity('shark')),false);
  assert.ok(swimSpeed(0,0,false,SPECIES.shark,1,1)>0);
  assert.ok(swimSpeed(0,-1,false,SPECIES.shark,1,1)>0);
  assert.equal(swimSpeed(0,0,false,SPECIES.reef,1,1),0);
  assert.ok(swimSpeed(0,-1,false,SPECIES.reef,1,1)<0);
  assert.ok(swimSpeed(0,-1,false,SPECIES.dolphin,1,1)>=0);
  assert.ok(swimSpeed(0,1,true,SPECIES.dolphin,1,.1)<=SPECIES.dolphin.acceleration*.1+1e-8);
});
test('sensory range and heading change which prey is detectable',()=>{
  const shark=entity('shark'),dolphin=entity('dolphin');
  const front=entity('reef',0,-5,-12),back=entity('reef',0,-5,9),far=entity('reef',0,-5,-70);
  assert.equal(detects(shark,front),true);
  assert.equal(detects(shark,back),false);
  assert.equal(detects(dolphin,back),true);
  assert.equal(detects(dolphin,far),false);
  assert.equal(nearestDetectedPrey(shark,[back,front,entity('dolphin',0,-5,-2)]),front);
  assert.equal(nearestDetectedPrey(dolphin,[front,back]),back);
});
test('dolphins consume oxygen underwater and recover it near the surface',()=>{
  const life=makeLife({species:'dolphin'});
  updateBreath(life,10,19);assert.equal(life.oxygen,50);
  updateBreath(life,.5,2);assert.equal(life.oxygen,100);
  updateBreath(life,5,39);assert.equal(life.cause,'suffocation');
  const fish=makeLife();updateBreath(fish,5,90);assert.equal(fish.alive,true);assert.equal(fish.oxygen,null);
});
test('species cannot interbreed; live offspring need a surviving carrier',()=>{
  const a=makeLife({species:'dolphin',age:4,sex:0,energy:100});
  const b=makeLife({species:'dolphin',age:4,sex:1,energy:100});
  assert.equal(canBreed(a,makeLife({species:'shark',age:4,sex:1})),false);
  const embryo=reproduce(a,b,100,()=>0);
  assert.equal(embryo.mode,'live');assert.equal(embryo.carrier,a);
  assert.equal(a.pregnant,true);assert.equal(canBreed(a,b),false);
  assert.equal(tickEgg(embryo,30),false);assert.equal(tickEgg(embryo,100),true);
  assert.equal(a.pregnant,false);
  const sharkA=makeLife({species:'shark',age:4,sex:0});
  const sharkB=makeLife({species:'shark',age:4,sex:1});
  const failed=reproduce(sharkA,sharkB,100,()=>0);
  sharkA.alive=false;assert.equal(tickEgg(failed,100),false);
});
test('fish and sharks use lateral tail motion, dolphins move horizontal flukes vertically',()=>{
  for(const id of ['reef','shark','dolphin']){
    const model=createFish(SPECIES[id].color,1,id);
    animateFish(model,.37,4,.8);
    assert.equal(model.userData.species,id);
    const tail=model.userData.tail.rotation;
    if(id==='dolphin'){assert.equal(tail.y,0);assert.ok(Math.abs(tail.x)>.01);}
    else {assert.equal(tail.x,0);assert.ok(Math.abs(tail.y)>.01);}
    const fins=model.userData.pectorals;
    assert.ok(fins[0].position.x<0&&fins[1].position.x>0);
  }
});
