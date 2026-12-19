import { afterEach, describe, expect, it, vi } from 'vitest';
import { environmentAt, DUSK_DURATION_S, COAST_EAST_M } from '../src/world/environment';
import { generateCityLayout, cityFootprintContains } from '../src/world/city-layout';
import { terrainHeight, DEFAULT_COMMAND, FIXED_DT } from '../src/core/contracts';
import { FlightEngine } from '../src/physics/engine';
import { FixedClock } from '../src/core/clock';
import { FlightRecorder } from '../src/core/replay';
import { DEFAULT_PREFERENCES, loadPreferences, writeJson } from '../src/persistence/storage';

afterEach(()=>vi.unstubAllGlobals());
describe('independent dusk acceptance',()=>{
  it('transitions continuously and monotonically to night, then holds instead of jumping back',()=>{
    let old=environmentAt(0);
    for(let t=1;t<=DUSK_DURATION_S;t++){
      const sample=environmentAt(t);
      expect(sample.progress).toBeGreaterThanOrEqual(old.progress);
      expect(sample.cityLights).toBeGreaterThanOrEqual(old.cityLights);
      expect(sample.night).toBeGreaterThanOrEqual(old.night);
      expect(sample.sunElevation).toBeLessThanOrEqual(old.sunElevation);
      for(const key of ['skyTop','skyHorizon','fogColor','sunColor'] as const) sample[key].forEach((v,i)=>{
        expect(v).toBeGreaterThanOrEqual(0);expect(v).toBeLessThanOrEqual(1);
        expect(Math.abs(v-old[key][i])).toBeLessThan(0.03);
      });old=sample;
    }
    expect(environmentAt(0).clock).toBe('18:00');
    expect(environmentAt(DUSK_DURATION_S).clock).toBe('20:00');
    expect(environmentAt(DUSK_DURATION_S).cityLights).toBe(1);
    expect(environmentAt(10000)).toEqual(environmentAt(DUSK_DURATION_S));
  });
  it('handles invalid time safely and keeps visual preview modes independent of physics time',()=>{
    for(const value of [-1,NaN,Infinity,-Infinity]) expect(environmentAt(value)).toEqual(environmentAt(0));
    for(const mode of ['sunset','twilight','night'] as const) expect(environmentAt(0,mode)).toEqual(environmentAt(10000,mode));
    expect(environmentAt(0,'night').night).toBe(1);
    expect(environmentAt(0,'twilight').progress).toBeGreaterThan(0);
  });
  it('freezes with the physical clock, resets to sunset and reproduces the same lighting during replay',()=>{
    const engine=new FlightEngine(), clock=new FixedClock(), recorder=new FlightRecorder();
    recorder.begin(engine.snapshot());
    const step=()=>{const command={...DEFAULT_COMMAND,sequence:engine.snapshot().tick};recorder.capture(command);engine.step(command);};
    for(let i=0;i<240;i++)clock.advance(FIXED_DT,false,step);
    const final=engine.snapshot(), light=environmentAt(final.simTimeS);
    clock.advance(60,true,step);expect(environmentAt(engine.snapshot().simTimeS)).toEqual(light);
    engine.restore(recorder.startReplay());let command;while((command=recorder.next()))engine.step(command);
    expect(environmentAt(engine.snapshot().simTimeS)).toEqual(light);
    expect(engine.snapshot().positionNedM).toEqual(final.positionNedM);
    engine.reset();expect(environmentAt(engine.snapshot().simTimeS).progress).toBe(0);
  });
});
describe('independent city and geography acceptance',()=>{
  it('keeps deterministic nested detail levels, stable IDs and terrain-aligned foundations',()=>{
    const low=generateCityLayout('low'),medium=generateCityLayout('medium'),high=generateCityLayout('high');
    expect(low.buildings).toHaveLength(1500);expect(medium.buildings).toHaveLength(3000);expect(high.buildings).toHaveLength(5000);
    expect(medium.buildings.slice(0,1500)).toEqual(low.buildings);
    expect(high.buildings.slice(0,3000)).toEqual(medium.buildings);
    expect(generateCityLayout('high')).toEqual(high);
    expect(new Set(high.buildings.map(b=>b.id)).size).toBe(5000);
    for(const b of high.buildings){
      expect(Object.values(b).filter(v=>typeof v==='number').every(Number.isFinite)).toBe(true);
      expect(b.east-b.width/2).toBeGreaterThan(COAST_EAST_M);
      expect(cityFootprintContains(b.north,b.east)).toBe(true);
      const base=Math.max(...[-1,1].flatMap(n=>[-1,1].map(e=>terrainHeight(b.north+n*b.depth/2,b.east+e*b.width/2))));
      expect(b.baseM).toBe(base);
    }
  });
  it('preserves the runway reserve and keeps road endpoints within the city',()=>{
    for(let n=-1900;n<=1900;n+=100)for(let e=-140;e<=350;e+=40)expect(cityFootprintContains(n,e)).toBe(false);
    for(let n=-10000;n<35000;n+=137){expect(terrainHeight(n,0)).toBe(0);expect(terrainHeight(n,-3000)).toBe(0);}
    for(const road of generateCityLayout().roads)for(const sign of [-1,1]){
      expect(cityFootprintContains(road.north+(road.orientation==='north'?sign*road.length/2:0),road.east+(road.orientation==='east'?sign*road.length/2:0))).toBe(true);
    }
    expect(cityFootprintContains(NaN,1000)).toBe(false);
  });
});
it('persists supported scenery preferences, rejects malformed values and migrates old preferences additively',()=>{
  const entries=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>entries.get(k)??null,setItem:(k:string,v:string)=>entries.set(k,v)});
  for(const mode of ['auto','sunset','twilight','night'] as const){writeJson('preferences',{...DEFAULT_PREFERENCES,environmentMode:mode});expect(loadPreferences().environmentMode).toBe(mode);}
  for(const value of ['bad',null,42,{}]){writeJson('preferences',{version:1,environmentMode:value});expect(loadPreferences().environmentMode).toBe('auto');}
  writeJson('preferences',{version:1,quality:'low'});expect(loadPreferences()).toMatchObject({quality:'low',environmentMode:'auto'});
});
