import { mergeProgress } from './progress.js';

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const SESSION_AGE = 60 * 60 * 24 * 14;
const OAUTH_AGE = 600;
const encoder = new TextEncoder();

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
const now = () => Math.floor(Date.now() / 1000);

function cookie(request, name) {
  return (request.headers.get('Cookie') ?? '').split(';').map(part => part.trim())
    .find(part => part.startsWith(name + '='))?.slice(name.length + 1);
}

function cookieName(url, key) {
  return url.protocol === 'https:' ? '__Host-spell-' + key : 'spell-' + key;
}

function setCookie(url, key, value, age) {
  return cookieName(url, key) + '=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age +
    (url.protocol === 'https:' ? '; Secure' : '');
}

function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function go(location, cookies = []) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}

function oauthAvailable(env, url) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.APP_ORIGIN === url.origin &&
    (url.protocol === 'https:' || url.hostname === 'localhost'));
}

async function authenticate(request, env, url) {
  const token = cookie(request, cookieName(url, 'session'));
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = await digest(token);
  const row = await env.DB.prepare('SELECT subject FROM sessions WHERE token_hash = ? AND expires > ?')
    .bind(hash, now()).first();
  return row ? { subject: row.subject, hash } : null;
}

async function login(env, url) {
  const state = random();
  const verifier = random();
  const target = new URL(AUTH);
  target.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: env.APP_ORIGIN + '/auth/callback',
    response_type: 'code', scope: 'openid', state,
    code_challenge: await digest(verifier), code_challenge_method: 'S256', prompt: 'select_account'
  });
  return go(target.href, [setCookie(url, 'oauth', state + '.' + verifier, OAUTH_AGE)]);
}

async function callback(request, env, url) {
  const clear = setCookie(url, 'oauth', '', 0);
  const failure = () => go('/?sign-in=failed', [clear]);
  const [state, verifier] = (cookie(request, cookieName(url, 'oauth')) ?? '').split('.');
  const code = url.searchParams.get('code');
  if (!state || !verifier || !code || state !== url.searchParams.get('state') || url.searchParams.has('error')) return failure();
  try {
    const token = await fetch(TOKEN, {
      method: 'POST',
      body: new URLSearchParams({
        code, code_verifier: verifier, client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: env.APP_ORIGIN + '/auth/callback',
        grant_type: 'authorization_code'
      })
    });
    if (!token.ok) return failure();
    const { access_token } = await token.json();
    if (typeof access_token !== 'string') return failure();
    const identity = await fetch(USERINFO, { headers: { Authorization: 'Bearer ' + access_token } });
    if (!identity.ok) return failure();
    const { sub } = await identity.json();
    if (typeof sub !== 'string' || !sub || sub.length > 255) return failure();
    const fresh = random();
    const old = await authenticate(request, env, url);
    const operations = [
      env.DB.prepare('DELETE FROM sessions WHERE expires <= ?').bind(now()),
      env.DB.prepare('INSERT INTO sessions (token_hash, subject, expires) VALUES (?, ?, ?)')
        .bind(await digest(fresh), sub, now() + SESSION_AGE)
    ];
    if (old) operations.push(env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(old.hash));
    await env.DB.batch(operations);
    return go('/', [clear, setCookie(url, 'session', fresh, SESSION_AGE)]);
  } catch {
    return failure();
  }
}

async function progress(env, subject) {
  return env.DB.prepare('SELECT snapshot, revision FROM progress WHERE subject = ?').bind(subject).first();
}

async function saveProgress(env, subject, input) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await progress(env, subject);
    const merged = mergeProgress(current ? JSON.parse(current.snapshot) : null, input);
    const data = JSON.stringify(merged);
    const result = current
      ? await env.DB.prepare('UPDATE progress SET snapshot = ?, revision = revision+1 WHERE subject = ? AND revision = ?')
        .bind(data, subject, current.revision).run()
      : await env.DB.prepare('INSERT OR IGNORE INTO progress (subject, snapshot) VALUES (?, ?)').bind(subject, data).run();
    if (result.meta.changes === 1) return json({ progress: merged });
  }
  return json({ error: 'Save conflict. Try again.' }, 409);
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  if (!path.startsWith('/auth/') && !path.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ error: 'Origin denied.' }, 403);
  const ready = oauthAvailable(env, url);
  if (method === 'GET' && path === '/auth/login') return ready ? login(env, url) : go('/?sign-in=unavailable');
  if (method === 'GET' && path === '/auth/callback') return ready ? callback(request, env, url) : go('/?sign-in=unavailable');
  const session = await authenticate(request, env, url);
  if (method === 'GET' && path === '/api/session') {
    const record = session && await progress(env, session.subject);
    return json({ googleAvailable: ready, signedIn: Boolean(session), progress: record ? JSON.parse(record.snapshot) : null });
  }
  if (method === 'POST' && path === '/auth/logout') {
    if (session) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.hash).run();
    return json({ signedIn: false }, 200, { 'Set-Cookie': setCookie(url, 'session', '', 0) });
  }
  if (method === 'PUT' && path === '/api/progress') {
    if (!session) return json({ error: 'Sign in to sync.' }, 401);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'Invalid content type.' }, 415);
    const body = await request.text();
    if (body.length > 4096) return json({ error: 'Progress payload too large.' }, 413);
    let data;
    try { data = JSON.parse(body); } catch { return json({ error: 'Invalid JSON.' }, 400); }
    if (!data || Array.isArray(data) || typeof data !== 'object') return json({ error: 'Invalid progress.' }, 400);
    return saveProgress(env, session.subject, data);
  }
  return json({ error: 'Route not found.' }, 404);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch {
      return json({ error: 'Service unavailable.' }, 503);
    }
  }
};
