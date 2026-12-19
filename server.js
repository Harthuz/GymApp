// Servidor estático mínimo (sem dependências)
//   node server.js            -> HTTP em 8080 (+ HTTPS em 8443 se houver certificado)
//   node server.js 9000 9443  -> portas personalizadas
// Para HTTPS, coloque certs/cert.pem e certs/key.pem (ex.: gerados pelo mkcert).
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = parseInt(process.argv[2] || process.env.PORT || '8080', 10);
const HTTPS_PORT = parseInt(process.argv[3] || process.env.HTTPS_PORT || '8443', 10);
const ROOT = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon',
};

function handler(req, res) {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  // Sirva somente o app. O keystore Android e a configuração do banco são privados.
  const asset = path.relative(ROOT, file).split(path.sep).join('/');
  if (!/^(?:index\.html|manifest\.webmanifest|icon\.svg|sw\.js|(?:js|css|icons)\/[\w.-]+\.(?:js|css|png))$/.test(asset)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Não encontrado'); }
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
    if (p.endsWith('sw.js')) headers['Service-Worker-Allowed'] = '/';
    res.writeHead(200, headers);
    res.end(data);
  });
}

function ips() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}

function findCerts() {
  const dir = path.join(ROOT, 'certs');
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.pem'));
  const key = files.find(f => /key/i.test(f));
  const cert = files.find(f => !/key/i.test(f));
  if (!key || !cert) return null;
  return { key: fs.readFileSync(path.join(dir, key)), cert: fs.readFileSync(path.join(dir, cert)) };
}

http.createServer(handler).listen(PORT, '0.0.0.0', () => {
  console.log(`\n  App de treino (HTTP):`);
  console.log(`  -> http://localhost:${PORT}   (no PC já funciona como PWA)`);
  for (const ip of ips()) console.log(`  -> http://${ip}:${PORT}`);

  const certs = findCerts();
  if (certs) {
    https.createServer(certs, handler).listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`\n  HTTPS (para instalar no celular):`);
      for (const ip of ips()) console.log(`  -> https://${ip}:${HTTPS_PORT}`);
      console.log('');
    });
  } else {
    console.log('\n  Sem certificado em certs/ — no celular o app abre, mas só instala como PWA via HTTPS.');
    console.log('  Veja o README (Tailscale ou mkcert).\n');
  }
});
