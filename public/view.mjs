const percent = new Intl.NumberFormat('ru', { style: 'percent', maximumFractionDigits: 2, minimumFractionDigits: 2 });
const number = new Intl.NumberFormat('ru');
const points = new Intl.NumberFormat('ru', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const collator = new Intl.Collator('ru');

/** @typedef {{id: number, name: string, portrait: string, matches: number, winRate: number, pickShare: number}} Hero */
/** @typedef {'name' | 'winRate' | 'pickShare' | 'matches'} SortKey */

/** @param {Hero[]} heroes @param {string} query @param {SortKey} key @param {boolean} ascending */
export function visibleHeroes(heroes, query, key, ascending) {
  const search = query.trim().toLocaleLowerCase('ru');
  return heroes.filter(hero => hero.name.toLocaleLowerCase('ru').includes(search)).sort((first, second) => {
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
  if (first.id === second.id) return 'Выберите двух разных героев.';
  const difference = points.format(Math.abs(first.winRate - second.winRate) * 100);
  const winRates = `${first.name} — ${percent.format(first.winRate)}, ${second.name} — ${percent.format(second.winRate)}.`;
  if (Number(difference.replace(',', '.')) === 0) return winRates;
  const leader = first.winRate > second.winRate ? first : second;
  return `${winRates} Винрейт ${leader.name} выше на ${difference} п. п.`;
}
