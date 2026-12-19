import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.env.AEROSIM_URL??'http://127.0.0.1:4173';
await mkdir('artifacts/screenshots',{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});
const report={url,viewport:{width:1280,height:720},deviceScaleFactor:0.65,profiles:[],errors:[],renderer:null,physicsFrozen:false};
try {
  const page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:report.deviceScaleFactor});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',response=>{if(response.status()>=400)report.errors.push(`HTTP ${response.status()} ${response.url()}`);});
  page.on('console',message=>{if(message.type()==='error')report.errors.push(message.text());});
  await page.addInitScript(()=>localStorage.setItem('aerosim:preferences',JSON.stringify({version:1,quality:'low',renderMode:'auto',environmentMode:'sunset',panelRatio:65})));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.__aerosim?.snapshot().tick>0,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>window.__aerosim.metrics().mode),'3d','3D WebGL must be active for this smoke');
  await page.locator('#pause-button').click();
  await page.waitForFunction(()=>window.__aerosim.metrics().paused);
  const initial=await page.evaluate(()=>window.__aerosim.snapshot());
  for(const phase of ['sunset','twilight','night']) {
    await page.locator('[data-setting="environmentMode"]').evaluate((select,value)=>{
      select.value=value;select.dispatchEvent(new Event('input',{bubbles:true}));
    },phase);
    await page.waitForFunction(value=>window.__aerosim.metrics().environment.mode===value,phase,{timeout:30000});
    // A rendered frame is needed after the preference, also when the physics clock is paused.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const metrics=await page.evaluate(()=>window.__aerosim.metrics());
    assert.equal(metrics.mode,'3d');assert.ok(metrics.drawCalls>5);
    assert.equal((await page.evaluate(()=>window.__aerosim.snapshot())).tick,initial.tick);
    await page.screenshot({path:`artifacts/screenshots/scenery-3d-${phase}.png`,style:'.paused-overlay{display:none!important}',timeout:60000});
    report.profiles.push({phase,...metrics});
    console.log(`PASS ${phase}: ${metrics.drawCalls} draw calls, tick ${initial.tick} frozen`);
  }
  report.renderer=await page.locator('.world-host canvas').first().evaluate(canvas=>{
    const gl=canvas.getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return {width:canvas.width,height:canvas.height,vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
  });
  report.physicsFrozen=true;assert.deepEqual(report.errors,[],'GLSL and page errors');
  console.log('PASS all three 3D lighting phases without page or shader errors');
} finally {
  await writeFile('artifacts/scenery-3d-smoke.json',JSON.stringify(report,null,2));
  await browser.close();
}
