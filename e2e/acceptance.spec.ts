import { test, expect, type Page } from '@playwright/test';
import type { FlightState } from '../src/core/contracts';
declare global { interface Window { __aerosim: { snapshot(): FlightState; metrics(): { fps:number;drawCalls:number;mode:string;paused:boolean } } } }
const snapshot = (page:Page) => page.evaluate(()=>window.__aerosim.snapshot());
test.beforeEach(async({page},testInfo)=>{
  if(testInfo.title.startsWith('native 2D preference')) {
    await page.addInitScript(()=>{if(!localStorage.getItem('aerosim:preferences'))localStorage.setItem('aerosim:preferences',JSON.stringify({version:1,quality:'low',renderMode:'2d',sensitivity:0.75,deadzone:0.08,panelRatio:65}));});
    return;
  }
  await page.addInitScript(()=>{
    const key='aerosim:preferences';
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({version:1,quality:'low',sensitivity:0.75,deadzone:0.08,panelRatio:65}));
    // Explicit functional 2D matrix on hosts where software 3D prevents reliable automation.
    // 3D visual and performance validation is recorded independently, never claimed by these tests.
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]) {
      return type==='webgl2'?null:Reflect.apply(original,this,[type,...args]);
    } as typeof original;
  });
});
async function ready(page:Page) {
  await page.goto('/');await page.waitForFunction(()=>window.__aerosim?.snapshot().tick>0);
  await expect(page.locator('#pfd-ias')).not.toHaveText('—');
  expect(await page.locator('.world-host').evaluate(e=>e.clientHeight)).toBeGreaterThan(200);
  expect(await page.locator('.world-host canvas').first().evaluate(e=>(e as HTMLCanvasElement).height)).toBeGreaterThan(100);
}
async function pause(page:Page) {
  if(!(await page.evaluate(()=>window.__aerosim.metrics().paused))) await page.locator('#pause-button').click();
  await expect(page.locator('#paused-overlay')).toBeVisible();
}
for(const viewport of [{width:1280,height:720},{width:1920,height:1080}]) {
  test(`2D functional cockpit ${viewport.width}x${viewport.height}, same tick and offline`,async({page,context})=>{
    await page.setViewportSize(viewport);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await ready(page);
    await page.screenshot({path:`artifacts/screenshots/functional-2d-${viewport.width}.png`});
    await pause(page);const s=await snapshot(page);
    await expect(page.locator('#pfd-ias')).toHaveText((s.iasMps*1.943844).toFixed(0));
    await expect(page.locator('#pfd-alt')).toHaveText((s.altitudeMslM*3.28084).toFixed(0));
    await expect(page.locator('#pfd-heading')).toHaveText(`${String(Math.round(s.headingRad*180/Math.PI)%360).padStart(3,'0')}°`);
    expect(await page.locator('#tick-value').innerText()).toContain(`TICK ${s.tick}`);
    for(const selector of ['.pfd','.mfd','.systems','.control-panel']) {
      const box=await page.locator(selector).boundingBox();expect(box).not.toBeNull();
      expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height);expect(box!.width).toBeGreaterThan(150);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`artifacts/screenshots/cockpit-${viewport.width}.png`});
    await context.setOffline(true);await page.locator('#pause-button').click();
    await expect.poll(async()=> (await snapshot(page)).tick).toBeGreaterThan(s.tick+10);
    await context.setOffline(false);expect(errors).toEqual([]);
  });
}
test('pause, reset, save/load, camera, map and panel actions',async({page})=>{
  await ready(page);await pause(page);const s=await snapshot(page);
  await page.waitForTimeout(250);expect((await snapshot(page)).tick).toBe(s.tick);
  await page.locator('[data-action="save"]').click();await expect(page.locator('#notice')).toContainText('salva');
  await page.locator('[data-action="reset"]').first().click();
  await expect.poll(async()=> (await snapshot(page)).sessionId).not.toBe(s.sessionId);
  await page.locator('[data-action="load"]').click();
  expect((await snapshot(page)).sessionId).toBe(s.sessionId);expect((await snapshot(page)).tick).toBe(s.tick);
  for(const name of ['ORBIT','SIDE','TOP','CHASE']) { await page.locator('[data-action="camera"]').click();await expect(page.locator('#camera-name')).toContainText(name); }
  await page.locator('[data-action="map"]').click();await expect(page.locator('#map-title')).toContainText('SYNTHETIC');
  await page.locator('[data-action="panel"]').click();await expect(page.locator('.flight-deck')).toBeHidden();
  await page.locator('[data-action="panel"]').click();await expect(page.locator('.flight-deck')).toBeVisible();
});
test('controls, manual AP override, preferences and focus loss',async({page})=>{
  await ready(page);
  await page.locator('[data-command="autopilotMode"]').selectOption('both');
  await expect.poll(async()=> (await snapshot(page)).autopilot.mode).toBe('both');
  await page.locator('.world-host').click({position:{x:350,y:200}});await page.keyboard.down('KeyD');await page.waitForTimeout(700);await page.keyboard.up('KeyD');
  await expect.poll(async()=> (await snapshot(page)).autopilot.mode).toBe('off');
  expect((await snapshot(page)).rollRad).toBeGreaterThan(0.01);
  await page.locator('[data-action="settings"]').click();
  await page.locator('[data-setting="quality"]').selectOption('low');
  await page.locator('[data-key="rollRight"]').press('KeyJ');
  await page.getByRole('button',{name:'Concluir',exact:true}).click();
  const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('aerosim:preferences')!));
  expect(p.quality).toBe('low');expect(p.keys.rollRight).toBe('KeyJ');
  await page.reload();await page.waitForFunction(()=>window.__aerosim?.snapshot().tick>0);
  await page.locator('[data-action="settings"]').click();await expect(page.locator('[data-setting="quality"]')).toHaveValue('low');
  await page.getByRole('button',{name:'Concluir',exact:true}).click();
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await expect.poll(()=>page.evaluate(()=>window.__aerosim.metrics().paused)).toBe(true);
});
test('WebGL unavailable gives explicit 2D fallback with live physics',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]) {
      return type==='webgl2'?null:Reflect.apply(original,this,[type,...args]);
    } as typeof original;
  });
  await ready(page);await expect(page.locator('#render-mode')).toHaveText('2D FALLBACK');
  expect(await page.evaluate(()=>window.__aerosim.metrics().mode)).toBe('2d');
  await expect(page.getByText(/Modo alternativo 2D/)).toBeVisible();
  const s=await snapshot(page);await expect.poll(async()=> (await snapshot(page)).tick).toBeGreaterThan(s.tick);
  await page.screenshot({path:'artifacts/screenshots/fallback-2d.png'});
});
test('recorded flight replays to the same final physical state',async({page})=>{
  await ready(page);await pause(page);
  await page.locator('[data-action="record"]').click();
  const initial=await snapshot(page);await page.locator('#pause-button').click();
  await expect.poll(async()=> (await snapshot(page)).tick).toBeGreaterThan(initial.tick+120);
  await pause(page);await page.locator('[data-action="record"]').click();const final=await snapshot(page);
  await page.locator('[data-action="replay"]').click();
  await expect(page.locator('#notice')).toContainText('Replay concluído');
  const replayed=await snapshot(page);
  expect(replayed.tick).toBe(final.tick);expect(replayed.positionNedM).toEqual(final.positionNedM);
  expect(replayed.attitudeWxyz).toEqual(final.attitudeWxyz);
});
test('installed web build reloads with the network offline',async({page,context})=>{
  const failures:string[]=[];
  page.on('pageerror',e=>{failures.push(`pageerror: ${e.message}`);console.log(failures.at(-1));});
  page.on('requestfailed',r=>{failures.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);console.log(failures.at(-1));});
  await ready(page);
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,{},{timeout:15000});
  console.log('offline diagnostics',await page.evaluate(async()=>({
    registrations:(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,active:r.active?.state,installing:r.installing?.state,waiting:r.waiting?.state})),
    caches:await caches.keys(),notice:document.querySelector('#notice')?.textContent,
  })));
  await page.reload({waitUntil:'domcontentloaded',timeout:15000});await page.waitForFunction(()=>window.__aerosim?.snapshot().tick>0&&!!navigator.serviceWorker.controller,{},{timeout:15000});
  console.log('offline controller ready');
  await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded',timeout:15000});
  console.log('offline navigation completed');
  await page.waitForFunction(()=>!!window.__aerosim,{},{timeout:15000});
  console.log('offline app',await page.evaluate(()=>window.__aerosim.metrics()));
  if(await page.evaluate(()=>window.__aerosim.metrics().paused)) await page.locator('#pause-button').click();
  await page.waitForFunction(()=>window.__aerosim?.snapshot().tick>0,{},{timeout:15000});
  await expect(page.locator('#pfd-alt')).not.toHaveText('—');
  expect(failures).toEqual([]);
});
test('native 2D preference persists and reloads without mocking WebGL',async({page})=>{
  await ready(page);
  expect(await page.evaluate(()=>window.__aerosim.metrics().mode)).toBe('2d');
  await expect(page.locator('#render-mode')).toHaveText('2D FALLBACK');
  await page.locator('[data-action="settings"]').click();
  await expect(page.locator('[data-setting="renderMode"]')).toHaveValue('2d');
  await page.locator('[data-setting="renderMode"]').selectOption('2d');
  await page.getByRole('button',{name:'Concluir',exact:true}).click();
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__aerosim);
  expect(await page.evaluate(()=>window.__aerosim.metrics().mode)).toBe('2d');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('aerosim:preferences')!).renderMode)).toBe('2d');
});
