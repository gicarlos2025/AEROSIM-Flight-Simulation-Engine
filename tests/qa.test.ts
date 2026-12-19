import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlightEngine } from '../src/physics/engine';
import { DEFAULT_COMMAND, terrainHeight } from '../src/core/contracts';
import { InputManager } from '../src/controls/input';
import { DEFAULT_PREFERENCES } from '../src/persistence/storage';

afterEach(()=>vi.unstubAllGlobals());

describe('independent acceptance regression', () => {
  it('keeps one physically consistent snapshot through ten simulated minutes', () => {
    const engine = new FlightEngine();
    for (let i=0;i<72000;i++) {
      engine.step({ ...DEFAULT_COMMAND, sequence:i, autopilotMode:'both' });
      if(i%1200 === 0) {
        const s=engine.snapshot();
        expect(s.validity).toBe('valid');
        expect(s.altitudeAglM).toBeCloseTo(s.altitudeMslM-terrainHeight(s.positionNedM[0],s.positionNedM[1]),8);
        expect(s.verticalSpeedMps).toBe(-s.velocityNedMps[2]);
        expect(Math.hypot(...s.attitudeWxyz)).toBeCloseTo(1,10);
        expect(s.tasMps).toBeCloseTo(Math.hypot(...s.velocityNedMps.map((v,j)=>v-s.weather.windNedMps[j])),8);
        expect(s.engines.every(e=>Number.isFinite(e.rpm)&&e.fuelKg>=0)).toBe(true);
      }
    }
    expect(engine.snapshot().tick).toBe(72000);
    expect(engine.snapshot().altitudeMslM).toBeGreaterThan(850);
  });
  it('restoring a session continues an identical physical trajectory', () => {
    const a=new FlightEngine();
    for(let i=0;i<600;i++) a.step({...DEFAULT_COMMAND,sequence:i,roll:0.03});
    const b=new FlightEngine();b.restore(JSON.parse(JSON.stringify(a.snapshot())));
    for(let i=600;i<1800;i++) {
      const c={...DEFAULT_COMMAND,sequence:i,pitch:0.01,roll:-0.02};a.step(c);b.step(c);
    }
    expect(b.snapshot()).toEqual(a.snapshot());
  });
  it('crosses north without discontinuity in the physical orientation', () => {
    const f=new FlightEngine();const angle=359.8*Math.PI/180;
    const s=f.snapshot();
    f.restore({...s, attitudeWxyz:[Math.cos(angle/2),0,0,Math.sin(angle/2)], bodyRatesRadps:[0,0,0.05]});
    let previous=f.snapshot().headingRad;let crossed=false;
    for(let i=0;i<300;i++) {
      f.step({...DEFAULT_COMMAND,sequence:i,yaw:0.05});const next=f.snapshot().headingRad;
      expect(Math.abs(Math.atan2(Math.sin(next-previous),Math.cos(next-previous)))).toBeLessThan(0.02);
      if(previous>6&&next<0.1) crossed=true;previous=next;
    }
    expect(crossed).toBe(true);
  });
  it('neutralizes controls on focus loss and gamepad disconnection', () => {
    const surface=new EventTarget();let pads:unknown[]=[{axes:[0.6,-0.5,0.2],buttons:[]}];
    vi.stubGlobal('window',surface);vi.stubGlobal('navigator',{getGamepads:()=>pads});
    const input=new InputManager(structuredClone(DEFAULT_PREFERENCES),()=>{});
    expect(input.poll(0.01).roll).toBeGreaterThan(0.1);
    pads=[];
    expect(input.poll(0.01).roll).toBe(0);
    input.patch({pitch:0.4,roll:0.5,yaw:0.2,brakes:1});
    surface.dispatchEvent(new Event('blur'));
    expect(input.poll(0.01)).toMatchObject({pitch:0,roll:0,yaw:0,brakes:0});
    input.dispose();
  });
});
