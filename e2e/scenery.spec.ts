import { test, expect, type Page } from '@playwright/test';
import { FlightEngine } from '../src/physics/engine';
import { DEFAULT_COMMAND } from '../src/core/contracts';

const metrics=(page:Page)=>page.evaluate(()=>window.__aerosim.metrics() as ReturnType<Window['__aerosim']['metrics']>&{environment:{mode:string;progress:number;phase:string;clock:string;cityLights:number}});
async function ready(page:Page){await page.goto('/');await page.waitForFunction(()=>!!window.__aerosim&&window.__aerosim.snapshot().tick>0);}
async function setPhase(page:Page,phase:string){await page.locator('[data-action="settings"]').click();await page.locator('[data-setting="environmentMode"]').selectOption(phase);await page.getByRole('button',{name:'Concluir',exact:true}).click();}
test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem('aerosim:preferences'))localStorage.setItem('aerosim:preferences',JSON.stringify({version:1,quality:'low',renderMode:'2d',environmentMode:'auto',sensitivity:0.75,deadzone:0.08,panelRatio:65}));});
});
test('coastal scenery phases are visible, persist, and pause with the physical snapshot',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await ready(page);
  expect((await metrics(page)).mode).toBe('2d');
  await expect(page.locator('#environment-phase')).toContainText('PÔR DO SOL');
  await setPhase(page,'sunset');await page.screenshot({path:'artifacts/screenshots/scenery-2d-sunset-1280.png'});
  await setPhase(page,'twilight');await expect(page.locator('#environment-phase')).toContainText('CREPÚSCULO');
  await page.screenshot({path:'artifacts/screenshots/scenery-2d-twilight-1280.png'});
  await setPhase(page,'night');await expect(page.locator('#environment-phase')).toContainText('CIDADE ILUMINADA');
  expect((await metrics(page)).environment.cityLights).toBe(1);
  await page.screenshot({path:'artifacts/screenshots/scenery-2d-night-1280.png'});
  await page.reload();await page.waitForFunction(()=>!!window.__aerosim);
  expect((await metrics(page)).environment.mode).toBe('night');
  await setPhase(page,'auto');if(!(await metrics(page)).paused)await page.locator('#pause-button').click();
  const before=await metrics(page);const tick=await page.evaluate(()=>window.__aerosim.snapshot().tick);
  await page.waitForTimeout(300);expect((await metrics(page)).environment).toEqual(before.environment);
  expect(await page.evaluate(()=>window.__aerosim.snapshot().tick)).toBe(tick);expect(errors).toEqual([]);
});
test('automatic night restores from a physical session and scenery survives offline reload at 1080p',async({page,context})=>{
  await page.setViewportSize({width:1920,height:1080});await ready(page);
  const engine=new FlightEngine();for(let i=0;i<28800;i++)engine.step({...DEFAULT_COMMAND,sequence:i,autopilotMode:'both'});
  const session={version:1,state:engine.snapshot(),command:{...DEFAULT_COMMAND,sequence:28800,autopilotMode:'both'}};
  await page.evaluate(data=>localStorage.setItem('aerosim:session',JSON.stringify(data)),session);
  await page.locator('[data-action="load"]').click();await expect(page.locator('#environment-phase')).toContainText('CIDADE ILUMINADA');
  expect((await metrics(page)).environment.progress).toBe(1);
  await page.locator('#pause-button').click();await page.screenshot({path:'artifacts/screenshots/scenery-2d-auto-night-1920.png'});
  await setPhase(page,'night');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.__aerosim&&!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.__aerosim);
  await expect(page.locator('#environment-phase')).toContainText('CIDADE ILUMINADA');
  expect((await metrics(page)).environment.mode).toBe('night');
  if((await metrics(page)).paused)await page.locator('#pause-button').click();
  const tick=await page.evaluate(()=>window.__aerosim.snapshot().tick);await expect.poll(()=>page.evaluate(()=>window.__aerosim.snapshot().tick)).toBeGreaterThan(tick);
});
