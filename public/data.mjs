export const periods = [7, 14, 30];
const origin = 'https://api.deadlock-api.com';
const assetOrigin = 'https://assets-bucket.deadlock-api.com';
const controllerTimeout = 12_000;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === 'object' && value !== null;
}

/** @param {unknown} value @returns {value is number} */
function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** @param {URL} url @param {AbortSignal} signal */
async function fetchRows(url, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(controllerTimeout)]) });
  if (!response.ok) throw new Error(`Deadlock API: HTTP ${response.status}`);
  /** @type {unknown} */
  const payload = await response.json();
  if (!Array.isArray(payload)) throw new Error('Invalid Deadlock API response');
  /** @type {unknown[]} */
  const rows = payload;
  return rows;
}

/** @param {unknown} value */
function portraitUrl(value) {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return url.origin === assetOrigin && url.pathname.startsWith('/assets-api-res/images/heroes/') ? url.href : '';
  } catch {
    return '';
  }
}

/** @param {number} days @param {number} rank @param {number} now */
export function statsUrl(days, rank, now) {
  if (!periods.includes(days) || !Number.isInteger(rank) || rank < 0 || rank > 11 || !Number.isFinite(now)) {
    throw new RangeError('Invalid statistics filters');
  }
  const url = new URL('/v1/analytics/hero-stats', origin);
  const hour = Math.floor(now / 3_600_000) * 3600;
  url.searchParams.set('min_unix_timestamp', String(hour - days * 86_400));
  url.searchParams.set('game_mode', 'normal');
  url.searchParams.set('match_mode', 'ranked');
  if (rank > 0) {
    url.searchParams.set('min_average_badge', String(rank * 10 + 1));
    url.searchParams.set('max_average_badge', String(rank * 10 + 6));
  }
  return url;
}

/** @param {unknown[]} catalog @param {unknown[]} analytics */
export function buildHeroes(catalog, analytics) {
  /** @type {Map<number, {id: number, name: string, portrait: string}>} */
  const heroes = new Map();
  for (const hero of catalog) {
    if (!isRecord(hero) || !isCount(hero.id) || typeof hero.name !== 'string' || !hero.name.trim() || hero.player_selectable !== true) continue;
    const images = isRecord(hero.images) ? hero.images : {};
    heroes.set(hero.id, {
      id: hero.id,
      name: hero.name,
      portrait: portraitUrl(images.icon_image_small_webp),
    });
  }
  if (heroes.size === 0) throw new Error('Invalid hero catalog');

  /** @type {Map<number, {wins: number, matches: number}>} */
  const counts = new Map();
  for (const row of analytics) {
    if (!isRecord(row) || !isCount(row.hero_id) || !isCount(row.wins) || !isCount(row.matches) || row.wins > row.matches) {
      throw new Error('Invalid hero statistics');
    }
    if (counts.has(row.hero_id)) throw new Error('Duplicate hero statistics');
    counts.set(row.hero_id, { wins: row.wins, matches: row.matches });
  }
  const appearances = [...counts.values()].reduce((sum, row) => sum + row.matches, 0);
  const rows = [];
  for (const [id, hero] of heroes) {
    const row = counts.get(id);
    if (!row?.matches) continue;
    rows.push({
      ...hero,
      matches: row.matches,
      winRate: row.wins / row.matches,
      pickShare: row.matches / appearances,
    });
  }
  if (appearances && rows.length === 0) throw new Error('Hero statistics do not match the catalog');
  return rows;
}

/** @type {unknown[] | undefined} */
let catalog;

/** @param {number} days @param {number} rank @param {AbortSignal} signal */
export async function getHeroes(days, rank, signal) {
  const [heroCatalog, analytics] = await Promise.all([
    catalog ?? fetchRows(new URL('/v1/assets/heroes', origin), signal),
    fetchRows(statsUrl(days, rank, Date.now()), signal),
  ]);
  const rows = buildHeroes(heroCatalog, analytics);
  catalog = heroCatalog;
  return rows;
}
