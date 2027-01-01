// Serviço privado de um único celular. O PostgreSQL fica no loopback.
const { Pool } = require('pg');
const { isIPv4 } = require('node:net');
const fs = require('node:fs');
const env = process.env;
const host = env.VPN_IP, phone = env.PHONE_IP;
if (![host, phone].every(ip => isIPv4(ip) && ip !== '0.0.0.0')) {
  throw new Error('Defina VPN_IP e PHONE_IP com os IPv4 da VPN');
}
const pool = new Pool({ host: '127.0.0.1', max: 1, connectionTimeoutMillis: 4000, statement_timeout: 8000 });
pool.on('error', err => console.error('Banco indisponível', err.code));
const origins = new Set(['https://appassets.androidplatform.net', env.APP_ORIGIN].filter(Boolean));

async function handle(req, res) {
  const end = status => { res.writeHead(status); res.end(); };
  const allowed = req.socket.remoteAddress === phone;
  const originOK = origins.has(req.headers.origin);
  res.on('finish', () => console.info(req.method, res.statusCode,
    'celular autorizado:', allowed, 'origem autorizada:', originOK));
  if (!allowed) return end(403);
  if (req.method === 'GET' && req.url === '/gymapp/status') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end('GymApp conectado pela VPN. Volte ao aplicativo e sincronize.');
  }
  if (!originOK) return end(403);
  if (req.url !== '/gymapp/sync') return end(404);
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    if (req.headers['access-control-request-private-network'] === 'true') {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
    return end(204);
  }
  if (req.method !== 'POST') return end(405);
  if (req.headers['content-type'] !== 'application/json') return end(415);
  const chunks = [];
  let size = 0, payload;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16 * 1024 * 1024) return end(413);
      chunks.push(chunk);
    }
    const { version, exercises = [], workouts, sessions, active, runs = [] } = JSON.parse(Buffer.concat(chunks).toString());
    if (version !== 1 || !Array.isArray(exercises) || !Array.isArray(workouts) || !Array.isArray(sessions) || !Array.isArray(runs) ||
      !(active === null || (Array.isArray(active.logs) && Array.isArray(active.exercises)))) return end(400);
    payload = { version, exercises, workouts, sessions, active, runs };
  } catch { return end(400); }
  try {
    await pool.query(`INSERT INTO gymapp_snapshot (id, payload) VALUES (1, $1)
      ON CONFLICT (id) DO UPDATE SET payload = $1, synced_at = now()`, [payload]);
    end(204);
  } catch (err) {
    console.error('Falha ao gravar', err.code);
    end(503);
  }
}

const server = env.TLS_CERT || env.TLS_KEY
  ? require('node:https').createServer({ cert: fs.readFileSync(env.TLS_CERT), key: fs.readFileSync(env.TLS_KEY) }, handle)
  : require('node:http').createServer(handle);
server.requestTimeout = 15000;
server.listen(Number(env.SYNC_PORT || env.PGPORT || 5432), host, () => console.log('Sincronização em', server.address()));
