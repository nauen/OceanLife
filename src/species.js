// Species archetypes: biological differences are represented, but numeric movement,
// sensory range and life-history parameters are deliberately compressed for gameplay.
const freeze = Object.freeze;
export const SPECIES = freeze({
  reef: freeze({ id:'reef', name:'Reef fish', diet:'plankton', color:0xffcb74,
    adultSize:.33, cruise:1.55, burst:4.2, reverse:.6, minimum:0, acceleration:3.2,
    turn:2.1, vertical:2.4, current:.8, sense:18, fieldOfView:260, nearSense:3,
    school:12, preferredDepth:7, maturity:1.5, lifespan:10, metabolism:.19,
    incubation:.2, cooldown:.7, birth:'egg', camera:2.6, bite:.75 }),
  shark: freeze({ id:'shark', name:'Reef shark', diet:'fish', color:0x78949d,
    adultSize:.85, cruise:3.3, burst:7.5, reverse:0, minimum:.9, acceleration:2.1,
    turn:1.05, vertical:2.6, current:.45, sense:32, fieldOfView:170, nearSense:5,
    school:0, preferredDepth:12, maturity:2.5, lifespan:15, metabolism:.12,
    incubation:.75, cooldown:1.5, birth:'live', camera:5.7, bite:1.45 }),
  dolphin: freeze({ id:'dolphin', name:'Bottlenose dolphin', diet:'fish', color:0x7992a4,
    adultSize:1.03, cruise:3.8, burst:8.8, reverse:0, minimum:0, acceleration:2.8,
    turn:1.4, vertical:3.8, current:.38, sense:43, fieldOfView:150, nearSense:4,
    school:24, preferredDepth:5, maturity:3.5, lifespan:23, metabolism:.15,
    incubation:1.2, cooldown:2.5, birth:'live', breathSeconds:38, camera:6.7, bite:1.55 })
});
export function speciesOf(value) {
  const id = typeof value === 'string' ? value : value === true ? 'shark' :
    value?.species ?? value?.life?.species ?? (value?.predator ? 'shark' : 'reef');
  return SPECIES[id] ?? SPECIES.reef;
}
export function approach(current, target, amount) {
  return current + Math.max(-amount, Math.min(amount, target-current));
}
export function swimSpeed(speed, throttle, burst, traits, size, dt) {
  const desired = throttle < 0
    ? (traits.minimum>0?traits.minimum:throttle*traits.reverse*traits.cruise)
    : Math.max(traits.minimum, throttle*(burst?traits.burst:traits.cruise));
  return approach(speed, desired*(.55+.45*size), traits.acceleration*dt);
}
export function canEat(hunter, prey) {
  return hunter !== prey && hunter.life?.alive !== false && prey.life?.alive !== false &&
    speciesOf(hunter).diet === 'fish' && speciesOf(prey).diet === 'plankton';
}
export function distanceSquared(a,b) {
  return (a.x-b.x)**2+((a.y??0)-(b.y??0))**2+(a.z-b.z)**2;
}
export function detects(observer, target, multiplier=1) {
  const traits=speciesOf(observer), from=observer.pos, to=target.pos??target;
  const d2=distanceSquared(from,to);
  if(d2<=traits.nearSense**2)return true;
  if(d2>(traits.sense*multiplier)**2)return false;
  const dx=to.x-from.x,dz=to.z-from.z;
  const horizontal=Math.hypot(dx,dz);
  if(horizontal<1e-6)return true;
  const dot=(Math.sin(observer.heading??0)*dx-Math.cos(observer.heading??0)*dz)/horizontal;
  // Dolphin hearing is not constrained by visual orientation (simplified sonar).
  return traits.id==='dolphin' || dot>=Math.cos(traits.fieldOfView*Math.PI/360);
}
export function nearestDetectedPrey(hunter, candidates, multiplier=1) {
  let nearest=null,best=Infinity;
  for(const candidate of candidates) {
    if(!canEat(hunter,candidate)||!detects(hunter,candidate,multiplier))continue;
    const d2=distanceSquared(hunter.pos,candidate.pos);
    if(d2<best){nearest=candidate;best=d2;}
  }
  return nearest;
}
// Breathing is intentionally time-compressed. Only an air-breathing animal owns
// an oxygen reserve. Surface proximity replenishes it over several seconds.
export function updateBreath(life, depth, dt) {
  const traits=speciesOf(life);
  if(!traits.breathSeconds||!life.alive)return;
  life.oxygen=Math.max(0,Math.min(100,life.oxygen+dt*(depth<=.7?45:-100/traits.breathSeconds)));
  if(life.oxygen===0){life.alive=false;life.cause='suffocation';}
}
