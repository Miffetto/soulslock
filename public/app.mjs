import './site.mjs';
import { languageEvents, t } from './i18n.mjs';
import { getHeroes } from './data.mjs';
import { comparisonText, heroRows, visibleHeroes } from './view.mjs';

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

const search = element('search', HTMLInputElement);
const period = element('period', HTMLSelectElement);
const rank = element('rank', HTMLSelectElement);
const first = element('first', HTMLSelectElement);
const second = element('second', HTMLSelectElement);
const comparison = element('comparison', HTMLElement);
const rows = element('rows', HTMLTableSectionElement);
const status = element('status', HTMLElement);
const results = element('results', HTMLElement);
const notice = element('notice', HTMLElement);
const noticeText = element('notice-text', HTMLElement);
const retry = element('retry', HTMLButtonElement);
const sortButtons = document.querySelectorAll('button[data-sort]');

/** @type {import('./view.mjs').Hero[]} */
let heroes = [];
/** @type {import('./view.mjs').SortKey} */
let sort = 'winRate';
let ascending = false;
let request = new AbortController();
let phase = 'loading';

function renderComparison() {
  comparison.textContent = comparisonText(
    heroes.find(hero => String(hero.id) === first.value),
    heroes.find(hero => String(hero.id) === second.value),
  );
}

function renderRows() {
  const visible = visibleHeroes(heroes, search.value, sort, ascending);
  rows.replaceChildren(heroRows(visible));
  results.setAttribute('aria-busy', String(phase === 'loading'));
  retry.hidden = phase !== 'error';
  notice.hidden = visible.length > 0;
  if (phase === 'loading') {
    status.textContent = t('loading');
    noticeText.textContent = t('loadingMatches');
  } else if (phase === 'error') {
    status.textContent = t('statsUnavailable');
    noticeText.textContent = t('statsError');
  } else {
    status.textContent = t('heroCount', visible.length, heroes.length);
    noticeText.textContent = heroes.length ? t('noHeroMatches') : t('emptyFilter');
  }
}

function populateComparison() {
  const sorted = visibleHeroes(heroes, '', 'name', true);
  for (const select of [first, second]) {
    const selected = select.value;
    select.replaceChildren(new Option(t('selectHero'), ''), ...sorted.map(hero => new Option(hero.name, String(hero.id))));
    select.value = sorted.some(hero => String(hero.id) === selected) ? selected : '';
    select.disabled = sorted.length < 2;
  }
  renderComparison();
}

async function refresh() {
  request.abort();
  const current = new AbortController();
  request = current;
  heroes = [];
  phase = 'loading';
  first.disabled = true;
  second.disabled = true;
  renderComparison();
  renderRows();
  try {
    const updated = await getHeroes(Number(period.value), Number(rank.value), current.signal);
    if (current.signal.aborted) return;
    heroes = updated;
    phase = 'ready';
  } catch {
    if (current.signal.aborted) return;
    phase = 'error';
  }
  populateComparison();
  renderRows();
}

for (const button of sortButtons) {
  button.addEventListener('click', () => {
    const key = button.getAttribute('data-sort');
    if (key !== 'name' && key !== 'winRate' && key !== 'pickShare' && key !== 'matches') return;
    ascending = sort === key ? !ascending : key === 'name';
    sort = key;
    for (const cell of document.querySelectorAll('th[data-column]')) {
      if (cell.getAttribute('data-column') === sort) cell.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
      else cell.removeAttribute('aria-sort');
    }
    renderRows();
  });
}

search.addEventListener('input', renderRows);
first.addEventListener('change', renderComparison);
second.addEventListener('change', renderComparison);
period.addEventListener('change', refresh);
rank.addEventListener('change', refresh);
retry.addEventListener('click', refresh);
languageEvents.addEventListener('change', () => {
  for (const select of [first, second]) {
    const placeholder = select.options.item(0);
    if (placeholder) placeholder.textContent = t('selectHero');
  }
  renderComparison();
  renderRows();
});
void refresh();
