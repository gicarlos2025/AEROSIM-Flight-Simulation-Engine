import { defineConfig } from 'vite';
export default defineConfig({
  base: './', server: { host: '127.0.0.1' }, preview: { host: '127.0.0.1' },
  plugins: [{
    name: 'aerosim-offline',
    generateBundle(_options, bundle) {
      const assets = [...new Set(['./', './index.html', './favicon.svg', ...Object.keys(bundle).filter(name => !name.endsWith('.map')).map(name => `./${name}`)])];
      const cache = `aerosim-${Date.now()}`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const CACHE = ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(assets)};
const ASSET_URLS = new Set(ASSETS.map(asset => new URL(asset, self.location.href).href));
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('aerosim-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin || !ASSET_URLS.has(event.request.url)) return;
  // Only public build assets are eligible: preview's Vary:Origin differs for module requests.
  event.respondWith(caches.open(CACHE).then(cache => cache.match(event.request, { ignoreVary: true })).then(cached => cached || fetch(event.request)));
});
` });
    },
  }],
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 700 },
});
