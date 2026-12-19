import { describe, expect, it } from 'vitest';
import { DEFAULT_COMMAND, FIXED_DT, terrainHeight, type FlightState, type PilotCommand } from '../src/core/contracts';
import { FlightEngine } from '../src/physics/engine';

function run(engine: FlightEngine, seconds: number, command: Partial<PilotCommand> = {}) {
  for (let i=0;i<Math.round(seconds/FIXED_DT);i++) engine.step({...DEFAULT_COMMAND,...command,sequence:i});
  return engine.snapshot();
}
function restored(overrides: Partial<FlightState>) {
  const engine=new FlightEngine();
  engine.restore({...engine.snapshot(),...overrides});
  return engine;
}
describe('educational six degree of freedom dynamics',()=>{
  it('holds approximate trimmed flight for sixty seconds without altitude locking',()=>{
    const s=run(new FlightEngine(),60);
    expect(s.altitudeMslM).toBeGreaterThan(875);
    expect(s.altitudeMslM).toBeLessThan(930);
    expect(s.tasMps).toBeGreaterThan(65);
    expect(s.tasMps).toBeLessThan(80);
    expect(s.tick).toBe(7200);
    expect(s.simTimeS).toBe(60);
    expect(s.altitudeMslM).not.toBe(900);
  });
  it('publishes frozen consistent SI/NED snapshots and a new session on reset',()=>{
    const f=new FlightEngine(); const s=f.snapshot();
    expect(Object.isFrozen(s)).toBe(true);
    expect(Object.isFrozen(s.engines[0])).toBe(true);
    expect(Object.isFrozen(s.positionNedM)).toBe(true);
    expect(s.altitudeMslM).toBe(-s.positionNedM[2]);
    expect(s.altitudeAglM).toBe(s.altitudeMslM-terrainHeight(s.positionNedM[0],s.positionNedM[1]));
    expect(s.iasMps).toBeCloseTo(s.tasMps*Math.sqrt(s.weather.densityKgM3/1.225),10);
    expect(s.groundSpeedMps).toBeCloseTo(Math.hypot(s.velocityNedMps[0],s.velocityNedMps[1]),10);
    expect(s.tasMps).toBe(73); // 75m/s NED north minus 2m/s wind
    expect(f.snapshot()).toBe(s);
    f.reset(); expect(f.snapshot().sessionId).not.toBe(s.sessionId);
    expect(f.snapshot().tick).toBe(0);
  });
  it('replays identical commands deterministically and normalizes quaternion',()=>{
    const a=new FlightEngine(),b=new FlightEngine();
    const sa=run(a,30,{pitch:0.04,roll:0.03,yaw:0.01});
    const sb=run(b,30,{pitch:0.04,roll:0.03,yaw:0.01});
    expect({...sa,sessionId:''}).toEqual({...sb,sessionId:''});
    expect(Math.hypot(...sa.attitudeWxyz)).toBeCloseTo(1,12);
    expect(JSON.stringify(sa)).not.toMatch(/NaN|Infinity|null/);
  });
  it('pitch and roll commands change physical orientation and trajectory',()=>{
    const straight=run(new FlightEngine(),5);
    const pitch=run(new FlightEngine(),5,{pitch:0.1});
    const bank=run(new FlightEngine(),5,{roll:0.12});
    expect(pitch.pitchRad).toBeGreaterThan(straight.pitchRad+0.03);
    expect(pitch.altitudeMslM).toBeGreaterThan(straight.altitudeMslM+5);
    expect(bank.rollRad).toBeGreaterThan(0.2);
    expect(bank.headingRad).toBeGreaterThan(0.005);
  });
  it('falls under gravity when initial airspeed and lift are zero',()=>{
    const f=restored({velocityNedMps:[2,1,0],verticalSpeedMps:0});
    const s=run(f,1,{throttle:0});
    expect(s.altitudeMslM).toBeLessThan(898);
    expect(s.verticalSpeedMps).toBeLessThan(-5);
  });
  it('high angle of attack loses lift and produces stall warning, then descends',()=>{
    const f=new FlightEngine();
    let encountered=false;
    for(let i=0;i<45*120;i++) {
      f.step({...DEFAULT_COMMAND,sequence:i,pitch:0.25,throttle:0});
      encountered ||= f.snapshot().alerts.includes('STALL');
    }
    const stalled=f.snapshot();
    expect(encountered).toBe(true);
    expect(stalled.altitudeMslM).toBeLessThan(600);
    expect(stalled.verticalSpeedMps).toBeLessThan(-3);
  });
  it('flaps and gear increase deceleration against the clean configuration',()=>{
    const clean=run(new FlightEngine(),5,{throttle:0});
    const dirty=run(new FlightEngine(),5,{throttle:0,flaps:1,gearDown:true});
    expect(dirty.tasMps).toBeLessThan(clean.tasMps-2);
    expect(dirty.flaps01).toBeCloseTo(1,10);
    expect(dirty.gear).toBeCloseTo(1,10);
  });
  it('takes off from the same runway surface used by the world',()=>{
    const f=new FlightEngine(); f.reset('runway');
    for(let i=0;i<120*45;i++) f.step({...DEFAULT_COMMAND,sequence:i,throttle:1,flaps:0.35,gearDown:true,pitch:f.snapshot().tasMps>48?0.09:0});
    const s=f.snapshot();
    expect(s.onGround).toBe(false);
    expect(s.altitudeAglM).toBeGreaterThan(25);
    expect(s.alerts).not.toContain('HARD LANDING');
  });
  it('lands using contact impulse and brakes reduce ground speed',()=>{
    const base=new FlightEngine(); base.reset('runway');
    const state={...base.snapshot(),positionNedM:[0,0,-1.71] as const,altitudeMslM:1.71,altitudeAglM:1.71,velocityNedMps:[25,0,0.5] as const,verticalSpeedMps:-0.5};
    const coast=new FlightEngine(),brake=new FlightEngine();coast.restore(state);brake.restore(state);
    const c=run(coast,3,{throttle:0,gearDown:true});
    const b=run(brake,3,{throttle:0,gearDown:true,brakes:1});
    expect(b.onGround).toBe(true);
    expect(b.altitudeAglM).toBeCloseTo(1.7,8);
    expect(b.groundSpeedMps).toBeLessThan(c.groundSpeedMps-5);
    expect(b.alerts).not.toContain('HARD LANDING');
  });
  it('autopilot maintains altitude near its target',()=>{
    const s=run(new FlightEngine(),90,{autopilotMode:'both'});
    expect(Math.abs(s.altitudeMslM-900)).toBeLessThan(10);
    expect(Math.abs(s.rollRad)).toBeLessThan(0.05);
    expect(s.autopilot.mode).toBe('both');
  });
  it('rejects invalid commands and time steps before changing the state',()=>{
    const f=new FlightEngine(); const before=f.snapshot();
    for(const input of [{pitch:NaN},{roll:Infinity},{throttle:-1},{yaw:2},{sequence:-1},{gearDown:1},{autopilotMode:'invalid'},{targets:{headingRad:0,altitudeM:NaN}}]) {
      expect(()=>f.step({...DEFAULT_COMMAND,...input} as PilotCommand)).toThrow();
      expect(f.snapshot()).toBe(before);
    }
    expect(()=>f.step(DEFAULT_COMMAND,0.1)).toThrow();
  });
  it('discrete commands are idempotent by sequence, continuous axes remain live',()=>{
    const f=new FlightEngine();
    f.step({...DEFAULT_COMMAND,sequence:2,gearDown:true});
    for(let i=0;i<120;i++) f.step({...DEFAULT_COMMAND,sequence:1,gearDown:false,roll:0.2});
    expect(f.snapshot().gear).toBeGreaterThan(0.2);
    expect(f.snapshot().rollRad).toBeGreaterThan(0.05);
  });
  it('restores JSON snapshots and rejects corrupt or incompatible sessions',()=>{
    const f=new FlightEngine(); const s=run(f,5); const b=new FlightEngine();
    b.restore(JSON.parse(JSON.stringify(s)));
    expect(b.snapshot().positionNedM).toEqual(s.positionNedM);
    expect(b.snapshot().tick).toBe(s.tick);
    for(const bad of [{schemaVersion:2},{positionNedM:[0,0,NaN]},{attitudeWxyz:[0,0,0,0]},{engines:[]},{simTimeS:-1},{altitudeMslM:100},{weather:{windNedMps:[0,0,0],densityKgM3:1.225}}]) expect(()=>b.restore({...s,...bad} as FlightState)).toThrow();
  });
});
