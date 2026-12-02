import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { buildHeroes, statsUrl } from '../public/data.mjs';
import { comparisonText, visibleHeroes } from '../public/view.mjs';

const catalog = [
  { id: 1, name: 'Haze', player_selectable: true },
  { id: 2, name: 'Wraith', player_selectable: true, images: { icon_image_small_webp: 'https://other.example/hero.webp' } },
];
const analytics = [
  { hero_id: 1, wins: 9, matches: 20 },
  { hero_id: 2, wins: 12, matches: 20 },
  { hero_id: 3, wins: 4, matches: 10 },
];

test('joins heroes and calculates shares using all API appearances', () => {
  const [haze, wraith] = buildHeroes(catalog, analytics);
  assert.equal(haze.winRate, 0.45);
  assert.equal(haze.pickShare, 0.4);
  assert.equal(wraith.portrait, '');
});

test('rejects invalid counts and duplicate statistics', () => {
  assert.throws(() => buildHeroes(catalog, [{ hero_id: 1, wins: 2, matches: 1 }]), /Invalid/);
  assert.throws(() => buildHeroes(catalog, [...analytics, analytics[0]]), /Duplicate/);
  assert.deepEqual(buildHeroes(catalog, []), []);
});

test('uses stable hourly query buckets and validates the ranked filter', () => {
  const now = Date.parse('2026-12-02T13:34:11Z');
  const query = statsUrl(7, 11, now).searchParams;
  assert.equal(query.get('match_mode'), 'ranked');
  assert.equal(query.get('min_average_badge'), '111');
  assert.equal(query.get('max_average_badge'), '116');
  assert.equal(query.get('min_unix_timestamp'), String(Date.parse('2026-11-25T13:00:00Z') / 1000));
  assert.equal(statsUrl(7, 0, now).searchParams.has('min_average_badge'), false);
  assert.throws(() => statsUrl(29, 0, now), RangeError);
});

test('sorts numerically, searches by name and formats the comparison', () => {
  const heroes = buildHeroes(catalog, analytics);
  assert.equal(visibleHeroes(heroes, '', 'winRate', false)[0].name, 'Wraith');
  assert.equal(visibleHeroes(heroes, ' HAZ ', 'matches', false)[0].name, 'Haze');
  assert.match(comparisonText(heroes[0], heroes[1]), /Wraith has a 15\.00 percentage point lead\./);
});
