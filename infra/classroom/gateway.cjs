// Isolated teaching server. No production URL, key, user data or volume is mounted here.
const { Client } = require('pg');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { mkdir, rm } = require('node:fs/promises');
const { setTimeout: sleep } = require('node:timers/promises');

const origin = process.env.CLASSROOM_ORIGIN || 'https://proview.hoangpc.io.vn';
const password = 'Password@123'; // Deliberately public. Only this disposable server accepts it.
const accounts = new Set(['demo.author', 'demo.teacher', 'demo.reviewer', 'demo.admin']);
const token = () => randomBytes(32).toString('hex');
const ownerKey = token();
const db = new Client({
  host: 'demo-db',
  database: 'postgres',
  user: 'postgres',
  password: process.env.POSTGRES_PASSWORD,
});
const hours = 2 * 3600;
const slots = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, state: 'empty' }));
const attempts = new Map();
const cookieName = '__Secure-pv-classroom';
function settings(name) {
  return {
    NODE_ENV: 'production',
    APP_ENV: 'production',
    FRONTEND_URL: origin,
    COOKIE_SECURE: 'true',
    TRUST_PROXY: 'true',
    ENABLE_API_DOCS: 'false',
    SEED_DEMO: 'false',
    STORAGE_DRIVER: 'local',
    BIND_ADDRESS: '127.0.0.1',
    JWT_ACCESS_SECRET: token(),
    REFRESH_TOKEN_TTL_DAYS: '1',
    DATABASE_URL:
      'postgresql://demo_app:' +
      ownerKey +
      '@demo-db:5432/' +
      name +
      '?schema=public&connection_limit=5',
    STORAGE_LOCAL_PATH: '/sandbox/' + name,
    PATH: process.env.PATH,
    HOME: '/tmp',
  };
}
function launch(args, env, quiet = false) {
  const child = spawn(process.execPath, args, {
    env,
    stdio: ['ignore', quiet ? 'ignore' : 'inherit', 'inherit'],
  });
  return child;
}
async function task(args, env) {
  const proc = launch(args, env);
  const [code] = await once(proc, 'exit');
  if (code !== 0) throw new Error('Classroom preparation failed');
}
async function clear(slot) {
  slot.state = 'cleaning';
  slot.key = null;
  if (slot.proc && slot.proc.exitCode === null && slot.proc.signalCode === null) {
    const stopped = once(slot.proc, 'exit');
    slot.proc.kill();
    const timeout = setTimeout(() => slot.proc.kill('SIGKILL'), 4000);
    await stopped;
    clearTimeout(timeout);
  }
  slot.proc = null;
  await db.query('DROP DATABASE IF EXISTS pv_demo_' + slot.n + ' WITH (FORCE)');
  await rm('/sandbox/pv_demo_' + slot.n, { recursive: true, force: true });
  slot.state = 'empty';
}
async function prepare(slot) {
  slot.state = 'preparing';
  const name = 'pv_demo_' + slot.n;
  const env = { ...settings(name), PORT: String(4100 + slot.n) };
  await db.query('CREATE DATABASE ' + name + ' TEMPLATE pv_demo_base OWNER demo_app');
  await mkdir(env.STORAGE_LOCAL_PATH, { recursive: true });
  await task(['--import', 'tsx', 'prisma/seed.ts'], {
    ...env,
    APP_ENV: 'test',
    SEED_DEMO: 'true',
    CLASSROOM_FIXTURES: 'true',
    DEMO_PASSWORD: password,
  });
  slot.port = Number(env.PORT);
  slot.proc = launch(['dist/main.js'], env, true);
  for (let i = 0; i < 100; i++) {
    if (slot.proc.exitCode !== null) break;
    const ready = await fetch('http://127.0.0.1:' + slot.port + '/api/v1/health/ready', {
      signal: AbortSignal.timeout(1500),
    }).catch(() => null);
    if (ready?.ok) {
      await ready.text();
      slot.state = 'ready';
      slot.expires = Date.now() + hours * 1000;
      return;
    }
    await sleep(250);
  }
  throw new Error('Classroom process unavailable');
}
// Keep a spare ready, so opening the first scenario only needs a normal login.
function refill() {
  if (slots.some((s) => s.state === 'preparing' || s.state === 'ready')) return;
  const slot = slots.find((s) => s.state === 'empty');
  if (!slot) return;
  slot.job = prepare(slot).catch(async () => {
    await clear(slot);
    console.error('Classroom preparation failed');
  });
}
async function claim() {
  for (let i = 0; i < slots.length; i++) {
    const ready = slots.find((s) => s.state === 'ready');
    if (ready) {
      ready.key = token();
      ready.state = 'busy';
      ready.expires = Date.now() + hours * 1000;
      refill();
      return ready;
    }
    refill();
    const next = slots.find((s) => s.state === 'preparing');
    if (!next) return;
    await next.job;
    if (next.state === 'empty') return;
  }
}
function fail(res, status, message) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ code: 'CLASSROOM', message }));
}
function demoCookie(value, age) {
  return (
    cookieName +
    '=' +
    value +
    '; Path=/demo-api/v1; Max-Age=' +
    age +
    '; Secure; HttpOnly; SameSite=Strict'
  );
}
const expireRefresh =
  'pv_demo_refresh=; Path=/demo-api/v1/auth; Max-Age=0; Secure; HttpOnly; SameSite=Lax';
async function route(req, res) {
  const path = req.url.split('?')[0];
  if (path === '/ready') {
    if (!slots.some((s) => s.state === 'ready' || s.state === 'busy'))
      return fail(res, 503, 'Starting');
    res.setHeader('Cache-Control', 'no-store');
    return res.end('ready');
  }
  if (!path.startsWith('/demo-api/v1/')) return fail(res, 404, 'Unknown route');
  if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin !== origin)
    return fail(res, 403, 'Invalid origin');
  const cookies = Object.fromEntries(
    (req.headers.cookie || '').split(/; */).map((pair) => pair.split('=')),
  );
  const key = cookies[cookieName];
  let slot =
    key && slots.find((s) => s.key === key && s.state === 'busy' && s.expires > Date.now());
  if (path === '/demo-api/v1/reset' && req.method === 'POST') {
    if (req.headers['x-requested-with'] !== 'ProView') return fail(res, 403, 'Invalid request');
    if (slot) await clear(slot);
    refill();
    res.writeHead(204, {
      'Set-Cookie': [demoCookie('', 0), expireRefresh],
      'Cache-Control': 'no-store',
    });
    return res.end();
  }
  const ip = req.headers['x-forwarded-for'] || 'unknown';
  let loginBody;
  if (path === '/demo-api/v1/auth/login' && req.method === 'POST') {
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 1500) return fail(res, 413, 'Invalid credentials');
    }
    let auth;
    try {
      auth = JSON.parse(body);
    } catch {
      return fail(res, 400, 'Invalid request');
    }
    if (!accounts.has(auth?.identifier) || auth.password !== password)
      return fail(res, 401, 'Check the demo username and password.');
    loginBody = Buffer.from(
      JSON.stringify({ identifier: auth.identifier, password: auth.password }),
    );
    if (!slot) {
      const now = Date.now();
      const recent = (attempts.get(ip) || []).filter((t) => now - t < 60000);
      if (recent.length >= 8)
        return fail(res, 429, 'Please wait one minute before opening a new demo.');
      attempts.set(ip, [...recent, now]);
      slot = await claim();
      if (!slot)
        return fail(res, 503, 'All classroom workspaces are in use. Please try again later.');
    }
  }
  if (!slot) return fail(res, 401, 'The demo has ended. Select a role to start again.');
  const headers = { 'x-forwarded-for': ip };
  for (const key of [
    'origin',
    'content-type',
    'range',
    'authorization',
    'user-agent',
    'x-requested-with',
    'accept',
    'if-range',
    'idempotency-key',
  ]) {
    if (req.headers[key]) headers[key] = req.headers[key];
  }
  if (loginBody) {
    headers['content-type'] = 'application/json';
    headers['content-length'] = loginBody.length;
  } else if (req.headers['content-length'])
    headers['content-length'] = req.headers['content-length'];
  if (cookies.pv_demo_refresh && /^[\w-]+$/.test(cookies.pv_demo_refresh))
    headers.cookie = 'proview_refresh=' + cookies.pv_demo_refresh;
  const upstream = http.request(
    {
      hostname: '127.0.0.1',
      port: slot.port,
      path: req.url.replace(/^\/demo-api\//, '/api/'),
      method: req.method,
      headers,
      agent: false,
    },
    (reply) => {
      const result = { ...reply.headers, 'cache-control': 'no-store' };
      const ttl = Math.max(0, Math.ceil((slot.expires - Date.now()) / 1000));
      const setCookies = (reply.headers['set-cookie'] || []).map((v) =>
        v
          .replace(/^proview_refresh=/, 'pv_demo_refresh=')
          .replace('Path=/api/v1/auth', 'Path=/demo-api/v1/auth')
          .replace(/Max-Age=\d+/, 'Max-Age=' + ttl),
      );
      if (loginBody && reply.statusCode === 200) setCookies.push(demoCookie(slot.key, ttl));
      if (setCookies.length) result['set-cookie'] = setCookies;
      delete result.connection;
      res.writeHead(reply.statusCode, result);
      reply.on('error', () => res.destroy());
      reply.pipe(res);
    },
  );
  upstream.on('error', () => fail(res, 503, 'Demo temporarily unavailable.'));
  res.on('close', () => {
    if (!res.writableEnded) upstream.destroy();
  });
  if (loginBody) upstream.end(loginBody);
  else req.pipe(upstream);
}
async function main() {
  await db.connect();
  db.on('error', () => process.exit(1));
  // This server is only attached to the dedicated classroom Postgres instance.
  if (!(await db.query("SELECT 1 FROM pg_database WHERE datname='pv_demo_base'")).rowCount)
    throw new Error('Missing demo database');
  if (!(await db.query("SELECT 1 FROM pg_roles WHERE rolname='demo_app'")).rowCount)
    await db.query('CREATE ROLE demo_app LOGIN');
  await db.query("ALTER ROLE demo_app WITH PASSWORD '" + ownerKey + "'");
  await db.query('ALTER DATABASE pv_demo_base OWNER TO demo_app');
  for (const slot of slots) await clear(slot);
  await task(['scripts/prisma.cjs', 'migrate', 'deploy'], settings('pv_demo_base'));
  await prepare(slots[0]);
  setInterval(() => {
    for (const [ip, times] of attempts) if (times.at(-1) < Date.now() - 60000) attempts.delete(ip);
    for (const s of slots)
      if (
        ['busy', 'ready'].includes(s.state) &&
        (s.expires <= Date.now() || s.proc.exitCode !== null || s.proc.signalCode !== null)
      )
        clear(s).catch(() => process.exit(1));
    refill();
  }, 15000).unref();
  http
    .createServer(
      (req, res) =>
        void route(req, res).catch(() => fail(res, 503, 'Please reopen the classroom demo.')),
    )
    .listen(3400, '0.0.0.0');
}
main().catch(() => {
  console.error('Failed to initialize the isolated classroom');
  process.exit(1);
});
