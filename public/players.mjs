import { getPlayer, record, resolveVanity } from './player-data.mjs';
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
const login = element('steam-login', HTMLAnchorElement);
const logout = element('steam-logout', HTMLButtonElement);
const number = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('ru', { style: 'percent', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('ru', { dateStyle: 'medium' });
const ranks = ['', 'Initiate', 'Seeker', 'Acolyte', 'Sentinel', 'Mystic', 'Ritualist', 'Emissary', 'Oracle', 'Phantom', 'Ascendant', 'Eternus'];
const outcomes = ['Без результата', 'Победа', 'Поражение', 'Штраф', 'Штраф группы', 'Не засчитан'];
let controller = new AbortController();
let hasSession = false;

/** @param {number|null} badge */
function rankLabel(badge) {
  return badge !== null && ranks[Math.floor(badge / 10)] ? `${ranks[Math.floor(badge / 10)]} ${badge % 10 || ''}`.trim() : 'Нет данных';
}

/** @param {number} wins @param {number} losses */
function winRate(wins, losses) {
  return wins + losses ? percent.format(wins / (wins + losses)) : '—';
}

/** @param {string} account @param {Awaited<ReturnType<typeof getPlayer>>} data */
function render(account, { summary, names, name }) {
  const myProfile = hasSession && login.dataset.account === account;
  profileName.textContent = name || `Игрок ${account}`;
  profileAccount.textContent = myProfile ? `Мой профиль · Deadlock ID ${account}` : `Deadlock ID ${account}`;
  steamProfile.href = `https://steamcommunity.com/profiles/${steam64FromAccount(account)}/`;
  const metrics = [
    ['Матчи в выборке', number.format(summary.count)],
    ['Винрейт', winRate(summary.wins, summary.losses)],
    ['Средние K / D / A', summary.count ? [summary.kills, summary.deaths, summary.assists].map(value => number.format(value / summary.count)).join(' / ') : '—'],
    ['Последний ранг', rankLabel(summary.badge)],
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
    item.textContent = `${names.get(hero.id) ?? `Герой ${hero.id}`} · ${number.format(hero.played)} · ${winRate(hero.wins, hero.losses)}`;
    heroes.append(item);
  }
  heroList.replaceChildren(heroes);
  const rows = document.createDocumentFragment();
  for (const match of summary.matches) {
    const row = document.createElement('tr');
    for (const value of [String(match.id), date.format(match.date * 1000), names.get(match.hero) ?? `Герой ${match.hero}`,
      outcomes[match.outcome] ?? 'Без результата', `${match.kills} / ${match.deaths} / ${match.assists}`]) {
      row.insertCell().textContent = value;
    }
    rows.append(row);
  }
  matchList.replaceChildren(rows);
  breakdown.hidden = summary.count === 0;
  profile.hidden = false;
  status.textContent = summary.count ? '' : 'В доступной истории этого аккаунта матчей нет.';
}

/** @param {string} query @param {boolean} updateUrl */
async function lookup(query, updateUrl) {
  controller.abort();
  controller = new AbortController();
  const { signal } = controller;
  profile.hidden = true;
  const identity = parsePlayer(query);
  if (!identity) {
    status.textContent = 'Проверьте ID игрока или ссылку на профиль steamcommunity.com.';
    return;
  }
  status.textContent = 'Загружаем профиль игрока…';
  try {
    const account = identity.type === 'account' ? identity.value : await resolveVanity(identity.value, signal);
    if (signal.aborted) return;
    if (!account) {
      status.textContent = 'Эту ссылку найти не удалось. Попробуйте числовой Deadlock ID или ссылку с /profiles/.';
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
    render(account, data);
  } catch {
    if (!signal.aborted) status.textContent = 'Профиль сейчас не загрузился. Повторите поиск позже.';
  }
}

function openFromUrl() {
  const url = new URL(location.href);
  input.value = url.searchParams.get('player') ?? '';
  if (input.value) void lookup(input.value, false);
  else {
    controller.abort();
    profile.hidden = true;
    status.textContent = url.searchParams.get('steam') === 'failed' ? 'Steam не подтвердил вход. Попробуйте ещё раз.' : '';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  void lookup(input.value, true);
});
window.addEventListener('popstate', openFromUrl);
openFromUrl();

async function updateSession() {
  if (location.hostname.endsWith('.github.io')) return;
  try {
    const response = await fetch(new URL('./api/session', import.meta.url), { signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    /** @type {unknown} */
    const session = await response.json();
    if (!record(session) || session.enabled !== true) return;
    login.hidden = false;
    if (typeof session.account !== 'string') return;
    const identity = parsePlayer(session.account);
    if (identity?.type !== 'account' || identity.value !== session.account) return;
    hasSession = true;
    login.dataset.account = session.account;
    login.href = `?player=${session.account}`;
    login.textContent = 'Мой профиль';
    logout.hidden = false;
    if (!profile.hidden && new URL(location.href).searchParams.get('player') === session.account) {
      profileAccount.textContent = `Мой профиль · Deadlock ID ${session.account}`;
    }
  } catch {
    // The player lookup also runs on static hosting.
  }
}

logout.addEventListener('click', async () => {
  logout.disabled = true;
  try {
    const response = await fetch(new URL('./auth/logout', import.meta.url), { method: 'POST', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Sign-out failed');
    location.reload();
  } catch {
    logout.disabled = false;
    status.textContent = 'Не удалось выйти. Попробуйте ещё раз.';
  }
});
void updateSession();
