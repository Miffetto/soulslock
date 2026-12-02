import { language, t } from './i18n.mjs';

const percentOptions = { maximumFractionDigits: 2, minimumFractionDigits: 2 };

/** @typedef {{id: number, name: string, portrait: string, matches: number, winRate: number, pickShare: number}} Hero */
/** @typedef {'name' | 'winRate' | 'pickShare' | 'matches'} SortKey */

/** @param {Hero[]} heroes @param {string} query @param {SortKey} key @param {boolean} ascending */
export function visibleHeroes(heroes, query, key, ascending) {
  const collator = new Intl.Collator(language);
  const search = query.trim().toLocaleLowerCase(language);
  return heroes.filter(hero => hero.name.toLocaleLowerCase(language).includes(search)).sort((first, second) => {
    const difference = key === 'name' ? collator.compare(first.name, second.name) : first[key] - second[key];
    return difference * (ascending ? 1 : -1) || collator.compare(first.name, second.name) || first.id - second.id;
  });
}

/** @param {Hero} hero */
function heroName(hero) {
  const name = document.createElement('span');
  name.className = 'name';
  if (hero.portrait) {
    const image = document.createElement('img');
    image.className = 'portrait';
    image.alt = '';
    image.width = 38;
    image.height = 38;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = hero.portrait;
    name.append(image);
  }
  name.append(hero.name);
  return name;
}

/** @param {Hero[]} heroes */
export function heroRows(heroes) {
  const percent = new Intl.NumberFormat(language, { ...percentOptions, style: 'percent' });
  const number = new Intl.NumberFormat(language);
  const rows = document.createDocumentFragment();
  for (const hero of heroes) {
    const row = document.createElement('tr');
    row.insertCell().append(heroName(hero));
    const winRate = row.insertCell();
    winRate.textContent = percent.format(hero.winRate);
    if (hero.winRate !== 0.5) winRate.className = hero.winRate > 0.5 ? 'positive' : 'negative';
    row.insertCell().textContent = percent.format(hero.pickShare);
    row.insertCell().textContent = number.format(hero.matches);
    rows.append(row);
  }
  return rows;
}

/** @param {Hero | undefined} first @param {Hero | undefined} second */
export function comparisonText(first, second) {
  if (!first || !second) return '';
  if (first.id === second.id) return t('differentHeroes');
  const percent = new Intl.NumberFormat(language, { ...percentOptions, style: 'percent' });
  const points = new Intl.NumberFormat(language, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const difference = points.format(Math.abs(first.winRate - second.winRate) * 100);
  const winRates = `${first.name} — ${percent.format(first.winRate)}, ${second.name} — ${percent.format(second.winRate)}.`;
  if (Number(difference.replace(',', '.')) === 0) return winRates;
  const leader = first.winRate > second.winRate ? first : second;
  return `${winRates} ${t('higherWinRate', leader.name, difference)}`;
}
