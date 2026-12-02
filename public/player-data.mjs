import { parsePlayer } from './player-id.mjs';

const api = 'https://api.deadlock-api.com/v1/';

/** @param {unknown} value @returns {value is Record<string, unknown>} */
export function record(value) {
  return value !== null && typeof value === 'object';
}

/** @param {unknown} value @returns {value is number} */
function count(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** @param {URL|string} url @param {AbortSignal} signal @returns {Promise<unknown[]>} */
async function getList(url, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  /** @type {unknown} */
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('Invalid API response');
  return data;
}

/** @param {string} vanity @param {AbortSignal} signal */
export async function resolveVanity(vanity, signal) {
  if (!new URL(import.meta.url).hostname.endsWith('.github.io')) {
    const local = new URL('./api/steam-profile', import.meta.url);
    local.searchParams.set('vanity', vanity);
    const response = await fetch(local, { signal: AbortSignal.any([signal, AbortSignal.timeout(9_000)]) }).catch(() => null);
    if (response?.ok && response.headers.get('content-type')?.includes('application/json')) {
      /** @type {unknown} */
      const data = await response.json();
      if (record(data) && typeof data.account === 'string') {
        const identity = parsePlayer(data.account);
        if (identity?.type === 'account' && identity.value === data.account) return data.account;
      }
    }
  }
  signal.throwIfAborted();
  const url = new URL('players/steam-search', api);
  url.search = new URLSearchParams({ search_query: vanity, min_matches_played_last_30d: '0', limit: '50' }).toString();
  for (const result of await getList(url, signal)) {
    if (!record(result) || !count(result.account_id) || typeof result.profileurl !== 'string') continue;
    const link = parsePlayer(result.profileurl);
    if (link?.type === 'vanity' && link.value === vanity) return String(result.account_id);
  }
  return null;
}

/** @typedef {{id:number, hero:number, date:number, kills:number, deaths:number, assists:number, outcome:number, badge:number | null}} Match */

/** @param {unknown[]} history @param {string} account */
export function summarize(history, account) {
  /** @type {Map<number, Match>} */
  const matches = new Map();
  for (const row of history) {
    if (!record(row) || row.account_id !== Number(account) || !count(row.match_id) ||
        !count(row.hero_id) || !count(row.start_time) || row.start_time > 4294967295 ||
        !count(row.player_kills) || !count(row.player_deaths) || !count(row.player_assists) ||
        !count(row.player_match_outcome)) continue;
    matches.set(row.match_id, {
      id: row.match_id, hero: row.hero_id, date: row.start_time, kills: row.player_kills,
      deaths: row.player_deaths, assists: row.player_assists, outcome: row.player_match_outcome,
      badge: count(row.ranked_display_badge) && row.ranked_display_badge > 0 ? row.ranked_display_badge : null,
    });
  }
  if (history.length && !matches.size) throw new Error('Invalid match history');
  const ordered = [...matches.values()].sort((first, second) => second.date - first.date || second.id - first.id);
  /** @type {Map<number, {id:number, played:number, wins:number, losses:number}>} */
  const heroes = new Map();
  let wins = 0;
  let losses = 0;
  let kills = 0;
  let deaths = 0;
  let assists = 0;
  for (const match of ordered) {
    const hero = heroes.get(match.hero) ?? { id: match.hero, played: 0, wins: 0, losses: 0 };
    hero.played++;
    if (match.outcome === 1) { wins++; hero.wins++; }
    if (match.outcome === 2) { losses++; hero.losses++; }
    kills += match.kills;
    deaths += match.deaths;
    assists += match.assists;
    heroes.set(match.hero, hero);
  }
  return {
    count: ordered.length, wins, losses, kills, deaths, assists,
    badge: ordered.find(match => match.badge !== null)?.badge ?? null,
    matches: ordered.slice(0, 20),
    heroes: [...heroes.values()].sort((first, second) => second.played - first.played || first.id - second.id).slice(0, 5),
  };
}

/** @type {Promise<unknown[]>|undefined} */
let catalog;

/** @param {string} account @param {AbortSignal} signal */
export async function getPlayer(account, signal) {
  const profile = new URL('players/steam', api);
  profile.searchParams.set('account_ids', account);
  catalog ??= getList(new URL('assets/heroes', api), new AbortController().signal).catch(() => {
    catalog = undefined;
    return [];
  });
  const historyUrl = new URL(`players/${account}/match-history`, api);
  const [history, profiles, assets] = await Promise.all([
    getList(historyUrl, signal).catch(error => {
      if (error instanceof Error && error.message === 'HTTP 404') return [];
      throw error;
    }),
    getList(profile, signal).catch(() => []),
    catalog,
  ]);
  const summary = summarize(history, account);
  const steam = profiles.find(row => record(row) && row.account_id === Number(account));
  /** @type {Map<number,string>} */
  const names = new Map();
  for (const hero of assets) {
    if (record(hero) && count(hero.id) && typeof hero.name === 'string') names.set(hero.id, hero.name);
  }
  return { summary, names, name: record(steam) && typeof steam.personaname === 'string' ? steam.personaname : null };
}
