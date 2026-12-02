import { accountFromSteam64 } from '../public/player-id.mjs';

const endpoint = 'https://steamcommunity.com/openid/login';
const namespace = 'http://specs.openid.net/auth/2.0';
const flowLifetime = 600;
const sessionLifetime = 604800;
const encoder = new TextEncoder();
const requiredSignature = ['op_endpoint', 'claimed_id', 'identity', 'return_to', 'response_nonce', 'assoc_handle'];

/** @param {string} secret */
function keyFor(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** @param {Uint8Array} bytes */
function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/** @param {CryptoKey} key @param {string} purpose @param {string} value @param {number} lifetime */
async function seal(key, purpose, value, lifetime) {
  const data = `${value}.${Date.now() + lifetime * 1000}`;
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${purpose}.${data}`));
  return `${data}.${hex(new Uint8Array(signature))}`;
}

/** @param {CryptoKey} key @param {string} purpose @param {string} token */
async function unseal(key, purpose, token) {
  const parts = /^([a-z0-9]{1,64})\.(\d{13})\.([a-f0-9]{64})$/.exec(token);
  if (!parts || Number(parts[2]) <= Date.now()) return null;
  const signature = Uint8Array.from({ length: 32 }, (_, index) => Number.parseInt(parts[3].slice(index * 2, index * 2 + 2), 16));
  return await crypto.subtle.verify('HMAC', key, signature, encoder.encode(`${purpose}.${parts[1]}.${parts[2]}`)) ? parts[1] : null;
}

/** @param {Request} request @param {string} name */
function readCookie(request, name) {
  return request.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? '';
}

/** @param {string} name @param {string} value @param {number} age @param {boolean} secure */
function cookie(name, value, age, secure) {
  return `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** @param {string} location @param {string[]} [cookies] */
function redirect(location, cookies = []) {
  const headers = new Headers({ location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}

/** @param {URLSearchParams} params @param {string} returnTo */
async function verifyAssertion(params, returnTo) {
  const fields = new URLSearchParams();
  for (const [name, value] of params) {
    if (!name.startsWith('openid.')) continue;
    if (fields.has(name) || name.length > 100 || value.length > 2048) return null;
    fields.set(name, value);
  }
  const claimed = fields.get('openid.claimed_id') ?? '';
  const match = /^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(claimed);
  const account = match && accountFromSteam64(match[1]);
  const nonce = fields.get('openid.response_nonce') ?? '';
  const nonceDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z/.exec(nonce);
  const timestamp = Date.parse(nonceDate?.[0] ?? '');
  const signedFields = new Set((fields.get('openid.signed') ?? '').split(','));
  if (!account || !Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > flowLifetime * 1000 ||
      fields.get('openid.ns') !== namespace || fields.get('openid.mode') !== 'id_res' ||
      fields.get('openid.op_endpoint') !== endpoint || fields.get('openid.identity') !== claimed ||
      fields.get('openid.return_to') !== returnTo || !fields.get('openid.sig') ||
      !requiredSignature.every(field => signedFields.has(field))) return null;
  fields.set('openid.mode', 'check_authentication');
  const result = await fetch(endpoint, { method: 'POST', body: fields, redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!result.ok) throw new Error(`Steam verification HTTP ${result.status}`);
  const verification = (await result.text()).split(/\r?\n/).find(line => line.startsWith('is_valid:'))?.trim();
  if (verification === 'is_valid:false') return null;
  if (verification !== 'is_valid:true') throw new Error('Steam verification reply was unreadable');
  return account;
}

/** @param {string} vanity */
async function resolveProfile(vanity) {
  const result = await fetch(`https://steamcommunity.com/id/${encodeURIComponent(vanity)}/?xml=1`, {
    redirect: 'error',
    signal: AbortSignal.timeout(7000),
  });
  if (result.status === 404) return null;
  if (!result.ok) throw new Error('Steam profile request failed');
  const xml = await result.text();
  const match = /^(?:\uFEFF)?(?:<\?xml[^?]*\?>)?\s*<profile>\s*<steamID64>(\d{17})<\/steamID64>/.exec(xml);
  return match ? accountFromSteam64(match[1]) : null;
}

/** @param {unknown} data @param {number} [status] @param {string} [cache] */
function json(data, status = 200, cache = 'no-store') {
  return Response.json(data, { status, headers: { 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' } });
}

/** @typedef {{APP_ORIGIN?:string, SESSION_SECRET?:string}} Environment */

/** @param {Request} request @param {Environment} env */
export async function steamRoute(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/steam-profile' && request.method === 'GET') {
    const vanity = url.searchParams.get('vanity') ?? '';
    if (!/^[a-z0-9_-]{1,64}$/i.test(vanity)) return json({ account: null }, 400);
    try {
      return json({ account: await resolveProfile(vanity) }, 200, 'public, max-age=300');
    } catch {
      return json({ account: null }, 503);
    }
  }
  if (!['/api/session', '/auth/steam', '/auth/steam/continue', '/auth/steam/callback', '/auth/logout'].includes(url.pathname)) return null;
  const expectedMethod = url.pathname === '/auth/logout' ? 'POST' : 'GET';
  if (request.method !== expectedMethod) return new Response(null, { status: 405, headers: { Allow: expectedMethod } });
  const origin = env.APP_ORIGIN;
  const secret = env.SESSION_SECRET;
  if (!origin || !secret || !/^[a-f0-9]{64}$/i.test(secret) || new URL(origin).origin !== origin ||
      (new URL(origin).protocol !== 'https:' && !/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin))) {
    return url.pathname === '/api/session' ? json({ enabled: false, account: null }) : json({ error: 'Steam login unavailable' }, 503);
  }
  const secure = origin.startsWith('https:');
  const flowName = secure ? '__Host-soulslock_flow' : 'soulslock_flow';
  const sessionName = secure ? '__Host-soulslock_session' : 'soulslock_session';
  const key = await keyFor(secret);
  if (url.pathname === '/api/session') {
    return json({ enabled: true, account: await unseal(key, 'session', readCookie(request, sessionName)) });
  }
  if (url.pathname === '/auth/logout') {
    if (request.headers.get('origin') !== origin) return json({ error: 'Invalid origin' }, 403);
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store', 'Set-Cookie': cookie(sessionName, '', 0, secure) } });
  }
  const callback = new URL('/auth/steam/callback', origin);
  if (url.pathname === '/auth/steam') {
    const state = hex(crypto.getRandomValues(new Uint8Array(32)));
    return redirect(`${origin}/auth/steam/continue`, [cookie(flowName, await seal(key, 'flow', state, flowLifetime), flowLifetime, secure)]);
  }
  const expiredFlow = cookie(flowName, '', 0, secure);
  /** @param {'expired'|'failed'|'unavailable'} reason */
  const failed = reason => redirect(`${origin}/?steam=${reason}`, [expiredFlow]);
  const state = await unseal(key, 'flow', readCookie(request, flowName));
  if (!state) {
    console.warn(url.pathname === '/auth/steam/continue' ? 'Steam flow cookie missing before provider redirect' : 'Steam flow cookie missing at callback');
    return failed('expired');
  }
  if (url.pathname === '/auth/steam/continue') {
    callback.searchParams.set('state', state);
    const target = new URL(endpoint);
    target.search = new URLSearchParams({
      'openid.ns': namespace,
      'openid.mode': 'checkid_setup',
      'openid.realm': `${origin}/`,
      'openid.return_to': callback.href,
      'openid.claimed_id': `${namespace}/identifier_select`,
      'openid.identity': `${namespace}/identifier_select`,
    }).toString();
    return redirect(target.href);
  }
  if (url.searchParams.getAll('state').length !== 1 || url.searchParams.get('state') !== state || url.search.length > 12000) {
    console.warn('Steam callback state did not match');
    return failed('failed');
  }
  if (url.searchParams.get('openid.mode') === 'cancel') return failed('failed');
  callback.searchParams.set('state', state);
  try {
    const account = await verifyAssertion(url.searchParams, callback.href);
    if (!account) {
      console.warn('Steam assertion checks did not pass');
      return failed('failed');
    }
    return redirect(`${origin}/?player=${account}`, [
      expiredFlow,
      cookie(sessionName, await seal(key, 'session', account, sessionLifetime), sessionLifetime, secure),
    ]);
  } catch (error) {
    const message = error instanceof Error && /^Steam verification (HTTP \d{3}|reply was unreadable)$/.test(error.message)
      ? error.message
      : 'Steam verification network request failed';
    console.error(message);
    return failed('unavailable');
  }
}
