const response = await fetch('http://127.0.0.1:4173/');
console.log('HTML', response.status, Object.fromEntries(response.headers));
const html = await response.text();
const module = html.match(/src="([^"]+\.js)"/);
if (module) {
  const url = new URL(module[1], response.url);
  for (const headers of [{}, { Origin: 'http://127.0.0.1:4173' }]) {
    const asset = await fetch(url, { headers });
    console.log('ASSET', headers, asset.status, Object.fromEntries(asset.headers));
  }
}
