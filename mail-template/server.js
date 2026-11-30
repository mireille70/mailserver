// Serves the "site" folder with the brand from "brand/". Run: node server.js
// Settings (environment variables): PORT (default 8090), BRAND_PASSWORD (turns on the /brand-setup page)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { DEFAULT, clean, apply } = require('./brand');

const root = path.join(__dirname, 'site');
const brandDir = path.join(__dirname, 'brand');
const brandFile = path.join(brandDir, 'brand.json');
const port = Number(process.env.PORT) || 8091;
const password = process.env.BRAND_PASSWORD || '';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const logoTypes = { png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp' };

function loadBrand() {
  try { return clean(JSON.parse(fs.readFileSync(brandFile, 'utf8').replace(/^﻿/, ''))); }
  catch (e) {
    if (e.code !== 'ENOENT') console.error('brand/brand.json ignored: ' + e.message);
    return clean(DEFAULT);
  }
}
const send = (res, code, body, type = 'text/plain; charset=utf-8', extra = {}) =>
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...extra }).end(body);
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());

function save(req, res) {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > 3e6) req.destroy(); else chunks.push(c); });
  req.on('end', () => {
    try {
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!same(String(data.password || ''), password)) return setTimeout(() => send(res, 403, 'Wrong password.'), 1000);
      let logo = data.removeLogo ? '' : loadBrand().logo, file = null;
      if (data.logoData) {
        const m = /^data:(image\/(?:png|jpeg|svg\+xml|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data.logoData);
        if (!m) throw new Error('Logo must be a PNG, JPG, SVG or WebP image.');
        file = Buffer.from(m[2], 'base64');
        if (file.length > 2e6) throw new Error('Logo is larger than 2 MB.');
        logo = 'logo.' + Object.keys(logoTypes).find(k => logoTypes[k] === m[1]);
      }
      const brand = clean({ ...loadBrand(), ...data, logo });
      fs.mkdirSync(brandDir, { recursive: true });
      if (file) fs.writeFileSync(path.join(brandDir, logo), file);
      fs.writeFileSync(brandFile, JSON.stringify(brand, null, 2));
      send(res, 200, 'Saved. Reload any page to see the new brand.');
    } catch (e) { send(res, 400, e.message); }
  });
}

http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { return send(res, 404, 'Not found'); }

  if (name === '/brand-setup' && password) {
    if (req.method === 'POST') return save(req, res);
    const page = fs.readFileSync(path.join(__dirname, 'brand-setup.html'), 'utf8');
    return send(res, 200, page.replace('__BRAND__', () => JSON.stringify(loadBrand())), types['.html']);
  }
  if (name === '/brand-logo') {
    const { logo } = loadBrand();
    if (!logo) return send(res, 404, 'No logo');
    return fs.readFile(path.join(brandDir, logo), (err, data) => err ? send(res, 404, 'No logo')
      : send(res, 200, data, logoTypes[path.extname(logo).slice(1)], { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }));
  }

  const file = path.join(root, name === '/' ? 'index.html' : name);
  const type = types[path.extname(file)];
  if (!file.startsWith(root + path.sep) || !type) return send(res, 404, 'Not found');
  fs.readFile(file, 'utf8', (err, text) => err ? send(res, 404, 'Not found') : send(res, 200, apply(text, loadBrand()), type));
}).listen(port, '0.0.0.0', () => {
  console.log(loadBrand().name + ' Mail is running:');
  console.log('  This computer:  http://localhost:' + port);
  for (const [nic, list] of Object.entries(os.networkInterfaces()))
    for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log('  ' + nic + ':  http://' + a.address + ':' + port);
  console.log(password ? '  Brand setup:    /brand-setup' : '  Brand setup is off. Set BRAND_PASSWORD to turn it on.');
});
