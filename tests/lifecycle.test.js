import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY_SECONDS,MAX_POPULATION,makeLife,growth,stage,feed,kill,tickLife,canBreed,reproduce,tickEgg} from '../src/lifecycle.js';

test('juveniles mature and grow without exceeding adult size',()=>{
  const fish=makeLife();
  assert.equal(stage(fish),'JUVENILE');
  assert.equal(growth(fish),0.22);
  tickLife(fish,2*DAY_SECONDS,0.35);
  assert.equal(stage(fish),'ADULT');
  assert.equal(growth(fish),1);
});
test('feeding is capped and starvation is permanent',()=>{
  const fish=makeLife({energy:95});
  feed(fish,20); assert.equal(fish.energy,100);
  tickLife(fish,1000,1); assert.equal(fish.cause,'starvation');
  feed(fish,100); assert.equal(fish.energy,0);
  assert.equal(kill(fish,'predation'),false);
});
test('old age is a distinct cause of death',()=>{
  const fish=makeLife({age:9.99});
  tickLife(fish,2);
  assert.equal(fish.alive,false); assert.equal(fish.cause,'old age');
});
test('mating requires mature, compatible, nourished parents and respects capacity',()=>{
  const a=makeLife({age:2,sex:0}),b=makeLife({age:2,sex:1});
  assert.equal(canBreed(a,b),true);
  assert.equal(reproduce(a,b,MAX_POPULATION),null);
  const egg=reproduce(a,b,100,()=>0.8);
  assert.equal(egg.sex,1); assert.equal(a.energy,64);
  assert.equal(canBreed(a,b),false);
  assert.equal(tickEgg(egg,5),false);
  assert.equal(tickEgg(egg,8),true);
});
test('juveniles, same sex and different ecological types cannot reproduce',()=>{
  const a=makeLife({age:2,sex:0});
  assert.equal(canBreed(a,makeLife({age:0,sex:1})),false);
  assert.equal(canBreed(a,makeLife({age:2,sex:0})),false);
  assert.equal(canBreed(a,makeLife({age:4,sex:1,predator:true})),false);
});
