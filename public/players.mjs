import { language, languageEvents, t } from './i18n.mjs';
import { sessionAccount, sessionEvents } from './site.mjs';
import { getPlayer, resolveVanity } from './player-data.mjs';
import { parsePlayer, steam64FromAccount } from './player-id.mjs';

/**
 * @template {HTMLElement} ElementType
 * @param {string} id
 * @param {new () => ElementType} type
 */
function element(id, type) {
  const node = document.getElementById(id);
  if (!(node instanceof type)) throw new Error(`Missing element: ${id}`);
  return node;
}

const form = element('player-search', HTMLFormElement);
const input = element('player-query', HTMLInputElement);
const status = element('player-status', HTMLElement);
const profile = element('player-profile', HTMLElement);
const profileName = element('profile-name', HTMLElement);
const profileAccount = element('profile-account', HTMLElement);
const steamProfile = element('profile-steam', HTMLAnchorElement);
const profileSummary = element('profile-summary', HTMLDListElement);
const breakdown = element('profile-breakdown', HTMLElement);
const heroList = element('player-heroes', HTMLElement);
const matchList = element('player-matches', HTMLTableSectionElement);
const ranks = ['', 'Initiate', 'Seeker', 'Acolyte', 'Sentinel', 'Mystic', 'Ritualist', 'Emissary', 'Oracle', 'Phantom', 'Ascendant', 'Eternus'];
const outcomes = /** @type {const} */ (['noResult', 'win', 'loss', 'penalty', 'partyPenalty', 'unscored']);
let controller = new AbortController();
/** @type {{account:string, data:Awaited<ReturnType<typeof getPlayer>>}|null} */
let currentProfile = null;
/** @type {import('./i18n.mjs').TextKey|null} */
let statusKey = null;

/** @param {import('./i18n.mjs').TextKey|null} key */
function setStatus(key) {
  statusKey = key;
  status.textContent = key ? t(key) : '';
}

/** @param {number|null} badge */
function rankLabel(badge) {
  return badge !== null && ranks[Math.floor(badge / 10)] ? `${ranks[Math.floor(badge / 10)]} ${badge % 10 || ''}`.trim() : t('noData');
}

/** @param {number} wins @param {number} losses */
function winRate(wins, losses) {
  return wins + losses ? new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(wins / (wins + losses)) : '—';
}

/** @param {string} account @param {Awaited<ReturnType<typeof getPlayer>>} data */
function render(account, { summary, names, name }) {
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });
  const myProfile = sessionAccount === account;
  profileName.textContent = name || t('playerName', account);
  profileAccount.textContent = myProfile ? `${t('myProfile')} · Deadlock ID ${account}` : `Deadlock ID ${account}`;
  steamProfile.href = `https://steamcommunity.com/profiles/${steam64FromAccount(account)}/`;
  const metrics = [
    [t('sampledMatches'), number.format(summary.count)],
    [t('winRate'), winRate(summary.wins, summary.losses)],
    [t('averageKda'), summary.count ? [summary.kills, summary.deaths, summary.assists].map(value => number.format(value / summary.count)).join(' / ') : '—'],
    [t('latestRank'), rankLabel(summary.badge)],
  ];
  profileSummary.replaceChildren(...metrics.map(([label, value]) => {
    const metric = document.createElement('div');
    const title = document.createElement('dt');
    const detail = document.createElement('dd');
    title.textContent = label;
    detail.textContent = value;
    metric.append(title, detail);
    return metric;
  }));
  const heroes = document.createElement('ul');
  for (const hero of summary.heroes) {
    const item = document.createElement('li');
    item.textContent = `${names.get(hero.id) ?? `${t('hero')} ${hero.id}`} · ${number.format(hero.played)} · ${winRate(hero.wins, hero.losses)}`;
    heroes.append(item);
  }
  heroList.replaceChildren(heroes);
  const rows = document.createDocumentFragment();
  for (const match of summary.matches) {
    const row = document.createElement('tr');
    for (const value of [String(match.id), date.format(match.date * 1000), names.get(match.hero) ?? `${t('hero')} ${match.hero}`,
      t(outcomes[match.outcome] ?? 'noResult'), `${match.kills} / ${match.deaths} / ${match.assists}`]) {
      row.insertCell().textContent = value;
    }
    rows.append(row);
  }
  matchList.replaceChildren(rows);
  breakdown.hidden = summary.count === 0;
  profile.hidden = false;
  setStatus(summary.count ? null : 'missingMatches');
}

/** @param {string} query @param {boolean} updateUrl */
async function lookup(query, updateUrl) {
  controller.abort();
  controller = new AbortController();
  const { signal } = controller;
  profile.hidden = true;
  currentProfile = null;
  const identity = parsePlayer(query);
  if (!identity) {
    setStatus('invalidPlayer');
    return;
  }
  setStatus('loadingPlayer');
  try {
    const account = identity.type === 'account' ? identity.value : await resolveVanity(identity.value, signal);
    if (signal.aborted) return;
    if (!account) {
      setStatus('missingVanity');
      return;
    }
    const data = await getPlayer(account, signal);
    if (signal.aborted) return;
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set('player', account);
      url.searchParams.delete('steam');
      if (url.href !== location.href) history.pushState(null, '', url);
    }
    currentProfile = { account, data };
    render(account, data);
  } catch {
    if (!signal.aborted) setStatus('playerLoadError');
  }
}

function openFromUrl() {
  const url = new URL(location.href);
  input.value = url.searchParams.get('player') ?? '';
  if (input.value) void lookup(input.value, false);
  else {
    controller.abort();
    profile.hidden = true;
    currentProfile = null;
    const failure = url.searchParams.get('steam');
    setStatus(failure === 'expired' ? 'steamExpired' : failure === 'unavailable' ? 'steamUnavailable' : failure === 'failed' ? 'steamFailed' : null);
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void lookup(input.value, true);
});
window.addEventListener('popstate', openFromUrl);
openFromUrl();

function refreshProfile() {
  const priorStatus = statusKey;
  if (currentProfile) render(currentProfile.account, currentProfile.data);
  setStatus(priorStatus);
}
languageEvents.addEventListener('change', refreshProfile);
sessionEvents.addEventListener('change', refreshProfile);
sessionEvents.addEventListener('logout-error', () => setStatus('logoutFailed'));
