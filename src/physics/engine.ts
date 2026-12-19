import { clamp, DEFAULT_COMMAND, FIXED_DT, ORIGIN_ALTITUDE_M, terrainHeight, type FlightState, type PilotCommand, type Quat, type Vec3 } from '../core/contracts';

type V = [number, number, number];
type Q = [number, number, number, number];
const WIND: V = [2, 1, 0];
const G = 9.80665;
const AREA = 32;
const SPAN = 17;
const CHORD = 2;
const INERTIA: V = [22000, 33000, 48000];
const modes = ['off', 'heading', 'altitude', 'both'];
let sessionCounter = 0;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function rotate(q: Quat, v: Vec3): V {
  const [w, x, y, z] = q;
  const tx = 2 * (y * v[2] - z * v[1]);
  const ty = 2 * (z * v[0] - x * v[2]);
  const tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
function euler(q: Quat): V {
  const [w,x,y,z] = q;
  return [Math.atan2(2*(w*x+y*z),1-2*(x*x+y*y)), Math.asin(clamp(2*(w*y-z*x),-1,1)), (Math.atan2(2*(w*z+x*y),1-2*(y*y+z*z))+2*Math.PI)%(2*Math.PI)];
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function finite(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(finite);
  if (value && typeof value === 'object') return Object.values(value).every(finite);
  return true;
}
export function validateCommand(c: PilotCommand): void {
  if (!c || !finite(c) || !Number.isSafeInteger(c.sequence) || c.sequence < 0 || typeof c.gearDown !== 'boolean'
    || !modes.includes(c.autopilotMode) || !c.targets || !Number.isFinite(c.targets.headingRad) || !Number.isFinite(c.targets.altitudeM)) throw new Error('Invalid pilot command');
  for (const key of ['pitch','roll','yaw','trim'] as const) if (!Number.isFinite(c[key]) || Math.abs(c[key]) > 1) throw new Error(`Invalid ${key}`);
  for (const key of ['throttle','flaps','brakes'] as const) if (!Number.isFinite(c[key]) || c[key] < 0 || c[key] > 1) throw new Error(`Invalid ${key}`);
  if (Math.abs(c.targets.headingRad) > 1000 || c.targets.altitudeM < 0 || c.targets.altitudeM > 15000) throw new Error('Invalid autopilot target');
}

/** Pure educational 6-DOF engine. No DOM, timers, renderer or random instruments. */
export class FlightEngine {
  private pos: V = [0,0,-900];
  private vel: V = [75,1,0];
  private quat: Q = [1,0,0,0];
  private rates: V = [0,0,0];
  private fuel: [number,number] = [400,400];
  private power: [number,number] = [0.62,0.62];
  private gear = 0;
  private flaps = 0;
  private tick = 0;
  private time = 0;
  private session = '';
  private sequence = -1;
  private discrete = {gearDown:false, flaps:0, autopilotMode: DEFAULT_COMMAND.autopilotMode, targets:{...DEFAULT_COMMAND.targets}};
  private contact = false;
  private crashed = false;
  private cache: FlightState | undefined;
  constructor() { this.reset(); }

  reset(mode: 'flight'|'runway' = 'flight'): void {
    if (mode !== 'flight' && mode !== 'runway') throw new Error('Unknown starting mode');
    this.pos = mode === 'flight' ? [-2600,0,-900] : [-1200,0,-1.7];
    this.vel = mode === 'flight' ? [75,1,0] : [0,0,0];
    this.quat = mode === 'flight' ? [Math.cos(0.065/2),0,Math.sin(0.065/2),0] : [1,0,0,0];
    this.rates=[0,0,0]; this.fuel=[400,400]; this.power=mode==='flight'?[0.62,0.62]:[0,0];
    this.gear=mode==='flight'?0:1; this.flaps=0; this.tick=0; this.time=0;
    this.contact=mode==='runway'; this.crashed=false; this.sequence=-1;
    this.session=`flight-${Date.now().toString(36)}-${++sessionCounter}`;
    this.discrete={gearDown:mode==='runway',flaps:0,autopilotMode:'off',targets:{...DEFAULT_COMMAND.targets}};
    this.cache=undefined;
  }

  step(command: PilotCommand, dt = FIXED_DT): void {
    validateCommand(command);
    if (!Number.isFinite(dt) || Math.abs(dt - FIXED_DT) > 1e-12) throw new Error('Physics requires fixed 1/120 s step');
    if (command.sequence > this.sequence) {
      this.sequence=command.sequence;
      this.discrete={gearDown:command.gearDown,flaps:command.flaps,autopilotMode:command.autopilotMode,targets:{...command.targets}};
    }
    const [roll,pitch,heading]=euler(this.quat);
    let elevator=command.pitch, aileron=command.roll, rudder=command.yaw;
    if (this.discrete.autopilotMode==='heading' || this.discrete.autopilotMode==='both') {
      const bank=clamp(wrap(this.discrete.targets.headingRad-heading)*1.1,-0.4,0.4);
      aileron=clamp((bank-roll)*1.8-this.rates[0]*0.5,-0.65,0.65);
      rudder=clamp(-this.rates[2]*0.3,-0.2,0.2);
    }
    if (this.discrete.autopilotMode==='altitude' || this.discrete.autopilotMode==='both') {
      const targetPitch=0.065+clamp((this.discrete.targets.altitudeM+this.pos[2])*0.0015+this.vel[2]*0.018,-0.18,0.18);
      elevator=clamp((targetPitch-pitch)*1.6-this.rates[1]*0.5,-0.55,0.55);
    }
    const airNed: V=[this.vel[0]-WIND[0],this.vel[1]-WIND[1],this.vel[2]-WIND[2]];
    const body=rotate([this.quat[0],-this.quat[1],-this.quat[2],-this.quat[3]],airNed);
    const speed=Math.hypot(...body);
    const alpha=Math.atan2(body[2],Math.max(0.1,body[0]));
    const beta=Math.asin(clamp(body[1]/Math.max(speed,0.1),-1,1));
    const density=1.225*Math.exp(clamp(this.pos[2]/8500,-8,1));
    const dynamic=0.5*density*speed*speed;
    this.flaps+=clamp(this.discrete.flaps-this.flaps,-dt/3,dt/3);
    this.gear+=clamp((this.discrete.gearDown?1:0)-this.gear,-dt/4,dt/4);
    const stallAlpha=0.27+0.04*this.flaps;
    const attached=1/(1+Math.exp(clamp((Math.abs(alpha)-stallAlpha)*32,-60,60)));
    const cl=(0.25+4.8*alpha+0.55*this.flaps)*attached+0.65*Math.sin(2*alpha)*(1-attached);
    const cd=0.028+0.052*cl*cl+0.075*this.flaps+0.035*this.gear+0.55*(1-attached)+0.15*Math.sin(beta)**2;
    const lift=dynamic*AREA*cl;
    const drag=dynamic*AREA*cd;
    let thrust=0;
    for (const i of [0,1] as const) {
      const target=this.fuel[i]>0&&!this.crashed?command.throttle:0;
      this.power[i]+=(target-this.power[i])*Math.min(1,dt/1.2);
      this.fuel[i]=Math.max(0,this.fuel[i]-this.power[i]*0.035*dt);
      thrust+=5700*this.power[i]**2*Math.max(0.35,1-speed/340);
    }
    // Propulsive efficiency factor compensates nominal 73m/s cruise calibration.
    thrust*=1.275;
    const forceBody: V=[thrust-drag*Math.cos(alpha)+lift*Math.sin(alpha),-dynamic*AREA*0.7*beta,-drag*Math.sin(alpha)-lift*Math.cos(alpha)];
    const force=rotate(this.quat,forceBody);
    const mass=4600+this.fuel[0]+this.fuel[1];
    this.vel[0]+=force[0]/mass*dt;
    this.vel[1]+=force[1]/mass*dt;
    this.vel[2]+=(force[2]/mass+G)*dt;
    const [p,q,r]=this.rates;
    const inverseSpeed=1/Math.max(12,speed);
    const moments: V=[dynamic*AREA*SPAN*(0.11*aileron-0.055*beta-0.75*p*SPAN*inverseSpeed/2),
      dynamic*AREA*CHORD*(-0.9*(alpha-0.065)+0.65*elevator+0.22*command.trim-9*q*CHORD*inverseSpeed/2),
      dynamic*AREA*SPAN*(0.13*beta+0.075*rudder-0.55*r*SPAN*inverseSpeed/2)];
    this.rates=[p+(moments[0]+(INERTIA[1]-INERTIA[2])*q*r)/INERTIA[0]*dt,
      q+(moments[1]+(INERTIA[2]-INERTIA[0])*r*p)/INERTIA[1]*dt,
      r+(moments[2]+(INERTIA[0]-INERTIA[1])*p*q)/INERTIA[2]*dt];
    if(this.contact && speed<12) this.rates=this.rates.map(v=>v*Math.exp(-5*dt)) as V;
    const [w,x,y,z]=this.quat;
    const [np,nq,nr]=this.rates;
    const next: Q=[w+(-x*np-y*nq-z*nr)*dt/2,x+(w*np+y*nr-z*nq)*dt/2,y+(w*nq+z*np-x*nr)*dt/2,z+(w*nr+x*nq-y*np)*dt/2];
    const norm=Math.hypot(...next);
    this.quat=next.map(v=>v/norm) as Q;
    this.pos=this.pos.map((v,i)=>v+this.vel[i]!*dt) as V;
    const height=terrainHeight(this.pos[0],this.pos[1]);
    const groundDown=ORIGIN_ALTITUDE_M-height-(0.5+1.2*this.gear);
    this.contact=this.pos[2]>=groundDown;
    if(this.contact) {
      if(this.vel[2]>4.5 || this.gear<0.9 || Math.abs(roll)>0.45 || Math.abs(pitch)>0.4) this.crashed=true;
      this.pos[2]=groundDown;
      this.vel[2]=Math.min(0,this.vel[2]);
      const friction=(this.crashed?8:0.025*G+command.brakes*4.5)*dt;
      const groundSpeed=Math.hypot(this.vel[0],this.vel[1]);
      const ratio=Math.max(0,1-friction/Math.max(groundSpeed,1e-9));
      this.vel[0]*=ratio; this.vel[1]*=ratio;
      this.rates[0]*=Math.exp(-4*dt); this.rates[1]*=Math.exp(-1*dt);
    }
    if (!finite([this.pos,this.vel,this.quat,this.rates])) throw new Error('Non-finite physics state');
    this.tick++; this.time=this.tick*FIXED_DT; this.cache=undefined;
  }

  snapshot(): FlightState {
    if(this.cache) return this.cache;
    const [roll,pitch,heading]=euler(this.quat);
    const air: V=[this.vel[0]-WIND[0],this.vel[1]-WIND[1],this.vel[2]];
    const body=rotate([this.quat[0],-this.quat[1],-this.quat[2],-this.quat[3]],air);
    const alpha=Math.atan2(body[2],Math.max(0.1,body[0]));
    const tas=Math.hypot(...air);
    const density=1.225*Math.exp(clamp(this.pos[2]/8500,-8,1));
    const ias=tas*Math.sqrt(density/1.225);
    const agl=ORIGIN_ALTITUDE_M-this.pos[2]-terrainHeight(this.pos[0],this.pos[1]);
    const alerts: string[]=[];
    if(Math.abs(alpha)>0.235+0.04*this.flaps && tas>20) alerts.push('STALL');
    if(ias>135) alerts.push('OVERSPEED');
    if(agl<120 && this.vel[2]>2 && !this.contact) alerts.push('TERRAIN');
    if(this.fuel[0]+this.fuel[1]<100) alerts.push('LOW FUEL');
    if(this.crashed) alerts.push('HARD LANDING');
    if(this.gear>0.01&&this.gear<0.99) alerts.push('GEAR TRANSIT');
    this.cache=freeze({schemaVersion:1,sessionId:this.session,tick:this.tick,simTimeS:this.time,
      positionNedM:[...this.pos] as V,velocityNedMps:[...this.vel] as V,attitudeWxyz:[...this.quat] as Q,bodyRatesRadps:[...this.rates] as V,
      pitchRad:pitch,rollRad:roll,headingRad:heading,iasMps:ias,tasMps:tas,groundSpeedMps:Math.hypot(this.vel[0],this.vel[1]),
      altitudeMslM:ORIGIN_ALTITUDE_M-this.pos[2],altitudeAglM:agl,verticalSpeedMps:-this.vel[2],
      engines:this.power.map((power01,i)=>({rpm:power01>0.001?650+power01*1350:0,power01,fuelKg:this.fuel[i]!})),
      gear:this.gear,flaps01:this.flaps,onGround:this.contact,weather:{windNedMps:[...WIND] as V,densityKgM3:density},
      autopilot:{mode:this.discrete.autopilotMode,headingRad:this.discrete.targets.headingRad,altitudeM:this.discrete.targets.altitudeM},alerts,validity:'valid'} as FlightState);
    return this.cache;
  }

  restore(state: FlightState): void {
    const s=state;
    const vector=(v:unknown,n:number)=>Array.isArray(v)&&v.length===n&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
    if(!s||!finite(s)||s.schemaVersion!==1||s.validity!=='valid'||typeof s.sessionId!=='string'||s.sessionId.length>128
      ||!Number.isSafeInteger(s.tick)||s.tick<0||s.tick>1e12||!Number.isFinite(s.simTimeS)||Math.abs(s.simTimeS-s.tick*FIXED_DT)>1e-5
      ||!vector(s.positionNedM,3)||!vector(s.velocityNedMps,3)||!vector(s.attitudeWxyz,4)||!vector(s.bodyRatesRadps,3)
      ||Math.abs(Math.hypot(...s.attitudeWxyz)-1)>1e-5||Math.hypot(...s.velocityNedMps)>1000||Math.hypot(...s.bodyRatesRadps)>100
      ||s.positionNedM.some(v=>Math.abs(v)>1e8)||s.positionNedM[2]<-30000||s.positionNedM[2]>10000
      ||!Array.isArray(s.engines)||s.engines.length!==2||s.engines.some(e=>!e||!Number.isFinite(e.fuelKg)||e.fuelKg<0||e.fuelKg>400||!Number.isFinite(e.power01)||e.power01<0||e.power01>1||!Number.isFinite(e.rpm))
      ||![s.gear,s.flaps01].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||typeof s.onGround!=='boolean'
      ||!s.autopilot||!modes.includes(s.autopilot.mode)||!Number.isFinite(s.autopilot.headingRad)||!Number.isFinite(s.autopilot.altitudeM)
      ||!s.weather||!vector(s.weather.windNedMps,3)||s.weather.windNedMps.some((v,i)=>v!==WIND[i])||!Number.isFinite(s.weather.densityKgM3)
      ||!Array.isArray(s.alerts)||s.alerts.length>30||s.alerts.some(a=>typeof a!=='string'||a.length>100)
      ||!['pitchRad','rollRad','headingRad','iasMps','tasMps','groundSpeedMps','altitudeMslM','altitudeAglM','verticalSpeedMps'].every(k=>Number.isFinite((s as unknown as Record<string,unknown>)[k]))) throw new Error('Invalid flight snapshot');
    if(Math.abs(s.altitudeMslM-(ORIGIN_ALTITUDE_M-s.positionNedM[2]))>0.01||Math.abs(s.verticalSpeedMps+s.velocityNedMps[2])>0.01) throw new Error('Inconsistent flight snapshot');
    validateCommand({...DEFAULT_COMMAND,autopilotMode:s.autopilot.mode,targets:{headingRad:s.autopilot.headingRad,altitudeM:s.autopilot.altitudeM}});
    this.pos=[...s.positionNedM]; this.vel=[...s.velocityNedMps]; this.quat=[...s.attitudeWxyz]; this.rates=[...s.bodyRatesRadps];
    this.fuel=[s.engines[0]!.fuelKg,s.engines[1]!.fuelKg]; this.power=[s.engines[0]!.power01,s.engines[1]!.power01];
    this.gear=s.gear; this.flaps=s.flaps01; this.tick=s.tick; this.time=s.simTimeS; this.session=s.sessionId;
    this.contact=s.onGround; this.crashed=s.alerts.includes('HARD LANDING'); this.sequence=-1;
    this.discrete={gearDown:s.gear>=0.5,flaps:s.flaps01,autopilotMode:s.autopilot.mode,targets:{headingRad:s.autopilot.headingRad,altitudeM:s.autopilot.altitudeM}};
    this.cache=undefined;
  }
}
