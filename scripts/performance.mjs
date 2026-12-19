import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { performance } from 'node:perf_hooks';

// Node 26: execute the actual pure TS engine without a second benchmark implementation.
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.') && !specifier.endsWith('.ts')) {
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(candidate)) return next(candidate.href, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('.ts')) return { format: 'module', source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8')), shortCircuit: true };
    return next(url, context);
  },
});
const { FlightEngine } = await import('../src/physics/engine.ts');
const { DEFAULT_COMMAND } = await import('../src/core/contracts.ts');
await mkdir('artifacts', { recursive: true });
const engine = new FlightEngine();
let start = performance.now();
for (let i = 0; i < 120000; i++) { engine.step({ ...DEFAULT_COMMAND, sequence: i, autopilotMode: 'both' }); engine.snapshot(); }
const physics = { steps: 120000, durationMs: performance.now() - start, finalTick: engine.snapshot().tick };
physics.msPerStep = physics.durationMs / physics.steps;
console.log('PHYSICS', JSON.stringify(physics));
if (process.argv.includes('--physics-only')) {
  await writeFile('artifacts/physics-performance.json', JSON.stringify(physics, null, 2));
  process.exit(0);
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const webBuild = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^" ]+\.js/)?.[0] ?? 'unknown';
const results = { dateUtc: new Date().toISOString(), build: webBuild, completed: false, userAgent: '', renderer: null, physics, profiles: [], prolonged: null, contextLoss: null, offline: null, errors: [] };
try {
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', error => results.errors.push(error.message));
await page.goto(process.env.AEROSIM_URL || 'http://127.0.0.1:4173');
await page.waitForFunction(() => !!window.__aerosim);
await page.bringToFront();
results.userAgent = await page.evaluate(() => navigator.userAgent);
results.renderer = await page.evaluate(() => {
  const canvas = [...document.querySelectorAll('.world-host canvas')].find(c => getComputedStyle(c).display !== 'none');
  const gl = canvas?.getContext('webgl2');
  if (!gl) return null;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { vendor: gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR), renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) };
});
const measure = async durationMs => page.evaluate(async duration => {
  const deltas = []; const start = performance.now(); let last = start;
  const initial = window.__aerosim.snapshot();
  const memoryBefore = performance.memory?.usedJSHeapSize ?? null;
  await new Promise(resolve => {
    const frame = now => { deltas.push(now - last); last = now; if (now - start < duration) requestAnimationFrame(frame); else resolve(); };
    requestAnimationFrame(frame);
  });
  const sorted = [...deltas].sort((a,b) => a-b);
  const current = window.__aerosim.snapshot();
  return { frames: deltas.length, elapsedMs: performance.now()-start,
    fps: deltas.length * 1000 / (performance.now()-start),
    frameMsP50: sorted[Math.floor(sorted.length*.5)], frameMsP95: sorted[Math.floor(sorted.length*.95)],
    maxFrameMs: sorted.at(-1), memoryBefore, memoryAfter: performance.memory?.usedJSHeapSize ?? null,
    initialTick: initial.tick, finalTick: current.tick, finite: JSON.stringify(current).includes('null') === false,
    metrics: window.__aerosim.metrics(),
    canvas: [...document.querySelectorAll('.world-host canvas')].map(c => ({width:c.width,height:c.height,display:getComputedStyle(c).display})),
  };
}, durationMs);
for (const resolution of [{width:1280,height:720},{width:1920,height:1080}]) {
  await page.setViewportSize(resolution);
  for (const quality of ['low','medium','high']) {
    await page.evaluate(value => {
      const select = document.querySelector('[data-setting=quality]');
      select.value = value; select.dispatchEvent(new Event('input', { bubbles: true }));
    }, quality);
    await page.waitForTimeout(1000);
    const sample = { resolution, quality, ...await measure(8000) };
    results.profiles.push(sample);
    console.log('PROFILE', JSON.stringify(sample));
    await writeFile('artifacts/performance.json', JSON.stringify(results, null, 2));
    if (resolution.width === 1280 && quality === 'low') await page.screenshot({ path: 'artifacts/performance-1280x720-low.png' });
  }
}
await page.setViewportSize({width:1280,height:720});
await page.evaluate(() => {
  const select = document.querySelector('[data-setting=quality]');
  select.value = 'low'; select.dispatchEvent(new Event('input', { bubbles: true }));
});
results.prolonged = await measure(90000);
console.log('PROLONGED', JSON.stringify(results.prolonged));
const hasLoss = await page.evaluate(() => {
  const canvas = [...document.querySelectorAll('.world-host canvas')].find(c => getComputedStyle(c).display !== 'none');
  const gl = canvas?.getContext('webgl2'); const ext = gl?.getExtension('WEBGL_lose_context');
  if (!ext) return false; window.__lossExtension = ext; ext.loseContext(); return true;
});
if (hasLoss) {
  await page.waitForTimeout(500);
  const lost = await page.evaluate(() => window.__aerosim.metrics());
  await page.evaluate(() => window.__lossExtension.restoreContext());
  await page.waitForTimeout(1500);
  results.contextLoss = { lost, restored: await page.evaluate(() => window.__aerosim.metrics()) };
}
await context.setOffline(true);
results.offline = await measure(3000);
results.completed = true;
} finally {
  await browser.close();
  await writeFile('artifacts/performance.json', JSON.stringify(results, null, 2));
}
await writeFile('artifacts/performance.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));

const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
const rows = [];
for (const [path, info] of Object.entries(lock.packages)) {
  if (!path || !existsSync(`${path}/package.json`)) continue;
  const pkg = JSON.parse(await readFile(`${path}/package.json`, 'utf8'));
  rows.push(`| ${pkg.name} | ${pkg.version} | ${typeof pkg.license === 'string' ? pkg.license : JSON.stringify(pkg.license ?? info.license ?? 'consulte pacote')} | ${info.dev ? 'build/teste' : 'runtime'} |`);
}
await writeFile('docs/LICENSES.md', `# Inventário de licenças\n\nGerado dos pacotes realmente instalados e de package-lock.json. Os textos originais permanecem em node_modules de cada pacote; redistribuições devem preservar avisos correspondentes. Dependências de ferramentas não são empacotadas no JavaScript final.\n\n| Pacote | Versão | Licença declarada | Uso |\n|---|---|---|---|\n${rows.sort().join('\n')}\n\n## Desktop e recursos próprios\n\nPhotino.NET 4.0.16: Apache-2.0 (metadados NuGet locais). Photino.Native é sua dependência nativa; consultar também desktop/AeroSim.Desktop/obj/project.assets.json e pacote instalado. WebView2 é componente Microsoft do sistema e segue seus próprios termos. .NET Runtime segue licença MIT e avisos de terceiros distribuídos pelo SDK.\n\nModelos de aeronave, terreno, vegetação, nuvens, SVG, mapa, radar e som sintetizado são procedurais e originais deste projeto; nenhum asset externo foi baixado. O projeto declara MIT em package.json. Não há fontes web, imagens CDN, mapas ou sons comerciais.\n`);
