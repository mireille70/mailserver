// Serves the "site" folder to the local network. Run: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const root = path.join(__dirname, 'site');
const port = Number(process.env.PORT) || 8090;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { name = null; }
  const file = name && path.join(root, name === '/' ? 'index.html' : name);
  if (!file || !file.startsWith(root + path.sep) || !types[path.extname(file)]) {
    res.writeHead(404).end('Not found');
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)], 'Cache-Control': 'no-cache' }).end(data);
  });
}).listen(port, '0.0.0.0', () => {
  console.log('KounCard Mail is running:');
  console.log('  This computer:  http://localhost:' + port);
  for (const [nic, list] of Object.entries(os.networkInterfaces()))
    for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log('  ' + nic + ':  http://' + a.address + ':' + port);
});
