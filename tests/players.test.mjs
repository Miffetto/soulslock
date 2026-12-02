import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { accountFromSteam64, parsePlayer, steam64FromAccount } from '../public/player-id.mjs';
import { summarize } from '../public/player-data.mjs';
import { steamRoute } from '../server/steam.mjs';

test('normalizes Deadlock IDs and Steam profile URLs without rounding IDs', () => {
  const expected = { type: 'account', value: '4294967295' };
  assert.deepEqual(parsePlayer('4294967295'), expected);
  assert.deepEqual(parsePlayer('[U:1:4294967295]'), expected);
  assert.deepEqual(parsePlayer('steamcommunity.com/profiles/76561202255233023/?l=russian'), expected);
  assert.equal(steam64FromAccount(expected.value), '76561202255233023');
  assert.equal(accountFromSteam64('76561202255233024'), null);
  assert.deepEqual(parsePlayer('https://steamcommunity.com/id/KiwiK78/'), { type: 'vanity', value: 'kiwik78' });
  assert.equal(parsePlayer('https://steamcommunity.com.evil.example/id/KiwiK78'), null);
  assert.equal(parsePlayer('https://steamcommunity.com@evil.example/id/KiwiK78'), null);
  assert.equal(parsePlayer('https://steamcommunity.com/groups/foo'), null);
});

test('scores wins and losses and shows the latest rank in the matched account history', () => {
  const base = { account_id: 42, hero_id: 10, player_kills: 1, player_deaths: 2, player_assists: 3 };
  const summary = summarize([
    { ...base, match_id: 2, start_time: 10, player_match_outcome: 2, ranked_display_badge: 91 },
    { ...base, match_id: 3, start_time: 30, player_match_outcome: 5 },
    { ...base, match_id: 1, start_time: 20, player_match_outcome: 1, ranked_display_badge: 92 },
    { ...base, match_id: 4, start_time: 40, player_match_outcome: 1, account_id: 5 },
    { ...base, match_id: 3, start_time: 30, player_match_outcome: 5 },
  ], '42');
  assert.equal(summary.count, 3);
  assert.equal(summary.wins, 1);
  assert.equal(summary.losses, 1);
  assert.equal(summary.badge, 92);
  assert.equal(summary.matches[0].id, 3);
});

test('binds Steam assertion to the browser and verifies it with Steam before setting the session', async t => {
  const origin = 'https://soulslock.example';
  const env = { APP_ORIGIN: origin, SESSION_SECRET: '10'.repeat(32) };
  const start = await steamRoute(new Request(`${origin}/auth/steam`), env);
  const continuation = start.headers.get('location');
  assert.equal(continuation, `${origin}/auth/steam/continue`);
  const cookie = start.headers.getSetCookie()[0].split(';')[0];
  const noCookie = await steamRoute(new Request(continuation), env);
  assert.equal(noCookie.headers.get('location'), `${origin}/?steam=expired`);
  const next = await steamRoute(new Request(continuation, { headers: { cookie } }), env);
  const steam = new URL(next.headers.get('location'));
  const callback = new URL(steam.searchParams.get('openid.return_to'));
  callback.searchParams.set('openid.return_to', callback.href);
  const claimed = 'https://steamcommunity.com/openid/id/76561197960265770';
  const nonce = new Date().toISOString() + 'nonce';
  const endpoint = 'https://steamcommunity.com/openid/login';
  const values = {
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'id_res',
    'openid.op_endpoint': endpoint,
    'openid.claimed_id': claimed,
    'openid.identity': claimed,
    'openid.response_nonce': nonce,
    'openid.assoc_handle': 'handle',
    'openid.sig': 'signature',
    'openid.signed': 'op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
  };
  for (const [name, value] of Object.entries(values)) callback.searchParams.set(name, value);
  const verify = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, endpoint);
    assert.equal(init.body.get('openid.mode'), 'check_authentication');
    return new Response('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n');
  });
  const forged = await steamRoute(new Request(callback), env);
  assert.equal(forged.headers.get('location'), `${origin}/?steam=expired`);
  assert.equal(verify.mock.callCount(), 0);

  const signedIn = await steamRoute(new Request(callback, { headers: { cookie } }), env);
  assert.equal(verify.mock.callCount(), 1);
  assert.equal(signedIn.headers.get('location'), `${origin}/?player=42`);
  const [expired, session] = signedIn.headers.getSetCookie();
  assert.match(expired, /Max-Age=0/);
  assert.match(session, /HttpOnly; SameSite=Lax; Secure/);
  const request = new Request(`${origin}/api/session`, { headers: { cookie: session.split(';')[0] } });
  assert.deepEqual(await (await steamRoute(request, env)).json(), { enabled: true, account: '42' });
  const forgedLogout = await steamRoute(new Request(`${origin}/auth/logout`, { method: 'POST' }), env);
  assert.equal(forgedLogout.status, 403);
  const logout = await steamRoute(new Request(`${origin}/auth/logout`, { method: 'POST', headers: { origin } }), env);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  verify.mock.mockImplementation(async () => new Response(null, { status: 403 }));
  const upstreamError = await steamRoute(new Request(callback, { headers: { cookie } }), env);
  assert.equal(upstreamError.headers.get('location'), `${origin}/?steam=unavailable`);
});
