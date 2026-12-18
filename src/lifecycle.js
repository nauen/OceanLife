// Compressed ecological time: one simulated day = 60 seconds.
// Tunable game parameters, not measured life-history data for a named species.
export const DAY_SECONDS = 60;
export const REEF = Object.freeze({maturity: 1.5, lifespan: 10, metabolism: 0.19, incubation: 0.2, cooldown: 0.7});
export const PREDATOR = Object.freeze({maturity: 2.5, lifespan: 15, metabolism: 0.12, incubation: 0.4, cooldown: 1.5});
export const MAX_POPULATION = 145;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function makeLife({age=0, energy=80, sex=0, predator=false}={}) {
  return {age, energy, sex, predator, cooldown:0, alive:true, cause:null};
}

export function growth(life) {
  const traits = life.predator ? PREDATOR : REEF;
  return 0.22 + 0.78 * (1 - Math.pow(1-clamp(life.age / traits.maturity,0,1),2));
}

export function stage(life) {
  if (!life.alive) return 'DEAD';
  const traits = life.predator ? PREDATOR : REEF;
  return life.age < traits.maturity ? 'JUVENILE' : life.age >= traits.lifespan * 0.8 ? 'OLD' : 'ADULT';
}

export function feed(life, amount) {
  if (life.alive) life.energy = clamp(life.energy+amount,0,100);
}

export function kill(life, cause) {
  if (!life.alive) return false;
  life.alive = false;
  life.cause = cause;
  return true;
}

export function tickLife(life, seconds, effort=1) {
  if (!life.alive) return;
  const traits = life.predator ? PREDATOR : REEF;
  life.age += seconds / DAY_SECONDS;
  life.cooldown = Math.max(0,life.cooldown-seconds/DAY_SECONDS);
  life.energy = clamp(life.energy-seconds*traits.metabolism*Math.max(0.35,effort),0,100);
  if (life.energy <= 0) kill(life,'starvation');
  else if (life.age >= traits.lifespan) kill(life,'old age');
}

export function canBreed(a,b) {
  return a !== b && a.alive && b.alive && a.predator === b.predator &&
    a.sex !== b.sex && stage(a)==='ADULT' && stage(b)==='ADULT' &&
    a.energy>=65 && b.energy>=65 && a.cooldown===0 && b.cooldown===0;
}

export function reproduce(a,b,population,random=Math.random) {
  if (population>=MAX_POPULATION || !canBreed(a,b)) return null;
  const traits = a.predator ? PREDATOR : REEF;
  a.energy -= 16; b.energy -= 16;
  a.cooldown = b.cooldown = traits.cooldown;
  return { predator:a.predator, sex:random()<0.5?0:1, remaining:traits.incubation*DAY_SECONDS };
}

export function tickEgg(egg,seconds) {
  egg.remaining = Math.max(0,egg.remaining-seconds);
  return egg.remaining===0;
}
