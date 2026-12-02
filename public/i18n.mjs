const messages = {
  navigation: ['Main navigation', 'Основная навигация'],
  home: ['Soulslock home', 'Soulslock, главная'],
  language: ['Language', 'Язык'],
  players: ['Players', 'Игроки'],
  heroes: ['Heroes', 'Герои'],
  steamLogin: ['Sign in with Steam', 'Войти через Steam'],
  steamLogout: ['Sign out', 'Выйти'],
  myProfile: ['My profile', 'Мой профиль'],
  independent: ['Soulslock · An independent Deadlock site', 'Soulslock · независимый проект о Deadlock'],
  source: ['Data source · Deadlock API', 'Источник данных · Deadlock API'],
  cookieTitle: ['Cookies', 'Файлы cookie'],
  cookieText: ['Soulslock uses cookies to remember your language and keep you signed in to Steam.', 'Soulslock использует cookie, чтобы запомнить язык и сохранить вход через Steam.'],
  cookieOkay: ['Got it', 'Понятно'],
  gameStats: ['DEADLOCK STATISTICS', 'СТАТИСТИКА DEADLOCK'],
  findPlayer: ['Find a player', 'Найти игрока'],
  playerQuery: ['Deadlock ID or Steam profile link', 'Deadlock ID или ссылка Steam'],
  playerPlaceholder: ['Account ID or steamcommunity.com/id/…', 'ID игрока или steamcommunity.com/id/…'],
  searchButton: ['Search', 'Найти'],
  playerProfile: ['PLAYER PROFILE', 'ПРОФИЛЬ ИГРОКА'],
  openSteam: ['View Steam profile', 'Открыть Steam'],
  profileNote: ['Stats use the available Deadlock API match history. Rank comes from the latest match with a reported rank badge.', 'Показатели рассчитаны по доступной истории Deadlock API. Ранг взят из последней записи с рейтинговой эмблемой.'],
  playerHeroes: ['Most played heroes', 'Частые герои'],
  recentMatches: ['Recent matches', 'Последние матчи'],
  matchTable: ['Recent player matches', 'Последние матчи игрока'],
  match: ['Match', 'Матч'],
  date: ['Date', 'Дата'],
  hero: ['Hero', 'Герой'],
  outcome: ['Result', 'Исход'],
  ranked: ['RANKED MATCHES', 'РЕЙТИНГОВЫЕ МАТЧИ'],
  heroStats: ['Hero statistics', 'Статистика героев'],
  loading: ['Loading stats…', 'Загружаем данные…'],
  heroSearch: ['Find a hero', 'Поиск героя'],
  heroPlaceholder: ['For example, Haze', 'Например, Haze'],
  period: ['Period', 'Период'],
  averageRank: ['Average rank', 'Средний ранг'],
  days7: ['7 days', '7 дней'],
  days14: ['14 days', '14 дней'],
  days30: ['30 days', '30 дней'],
  allRanks: ['All ranks', 'Все ранги'],
  compareHeroes: ['Compare heroes', 'Сравнение героев'],
  firstHero: ['First hero', 'Первый герой'],
  secondHero: ['Second hero', 'Второй герой'],
  selectHero: ['Select a hero', 'Выбрать героя'],
  retry: ['Try again', 'Повторить запрос'],
  winRate: ['Win rate', 'Винрейт'],
  pickShare: ['Pick share', 'Доля пиков'],
  matches: ['Matches', 'Матчи'],
  noscript: ['Enable JavaScript to load statistics.', 'Для загрузки статистики включите JavaScript.'],
  method: ['How are these stats calculated?', 'Как считаются показатели'],
  methodText: ['This table uses standard-mode ranked matches in the Deadlock API sample. The rank filter uses the teams’ average rank. Win rate is the share of games a hero won. Pick share is the hero’s share of all recorded hero picks in the sample. Searching by name keeps the same denominator. Matches counts appearances for each hero.', 'Учитываются рейтинговые матчи стандартного режима из выборки Deadlock API. Ранг определяет средний ранг команд. Винрейт — доля побед героя. Доля пиков — доля героя среди всех выборов героев, доступных в этой выборке. Поиск по имени не меняет знаменатель. В столбце «Матчи» указано, сколько раз герой сыграл.'],
  noResult: ['No result', 'Без результата'],
  win: ['Win', 'Победа'],
  loss: ['Loss', 'Поражение'],
  penalty: ['Penalty', 'Штраф'],
  partyPenalty: ['Party penalty', 'Штраф группы'],
  unscored: ['Not scored', 'Не засчитан'],
  noData: ['No data', 'Нет данных'],
  playerName: ['Player {0}', 'Игрок {0}'],
  sampledMatches: ['Matches in sample', 'Матчи в выборке'],
  averageKda: ['Average K / D / A', 'Средние K / D / A'],
  latestRank: ['Latest rank', 'Последний ранг'],
  missingMatches: ['There are no matches in the available history for this player.', 'В доступной истории этого аккаунта матчей нет.'],
  invalidPlayer: ['Enter a valid player ID or steamcommunity.com profile link.', 'Проверьте ID игрока или ссылку на профиль steamcommunity.com.'],
  loadingPlayer: ['Loading player profile…', 'Загружаем профиль игрока…'],
  missingVanity: ['That Steam link could not be resolved. Try the Deadlock ID or a /profiles/ link.', 'Эту ссылку найти не удалось. Попробуйте числовой Deadlock ID или ссылку с /profiles/.'],
  playerLoadError: ['Could not load the profile. Try again later.', 'Профиль сейчас не загрузился. Повторите поиск позже.'],
  steamFailed: ['Steam sign-in could not be completed. Try again.', 'Вход через Steam не завершён. Попробуйте ещё раз.'],
  steamExpired: ['The Steam sign-in session expired or its cookie was blocked. Start again from Soulslock.', 'Сессия входа истекла или браузер заблокировал cookie. Начните вход заново из Soulslock.'],
  steamUnavailable: ['Soulslock could not reach Steam to verify your sign-in. Try again later.', 'Soulslock не смог связаться со Steam для проверки входа. Попробуйте позже.'],
  logoutFailed: ['Could not sign out. Try again.', 'Не удалось выйти. Попробуйте ещё раз.'],
  loadingMatches: ['Fetching match statistics.', 'Запрашиваем статистику матчей.'],
  statsUnavailable: ['Stats unavailable', 'Данные недоступны'],
  statsError: ['Could not load Deadlock statistics. Try again.', 'Не удалось получить статистику Deadlock. Попробуйте ещё раз.'],
  heroCount: ['Showing {0} of {1} heroes', 'Показано героев: {0} из {1}'],
  noHeroMatches: ['No heroes match this search.', 'По этому запросу герои не найдены.'],
  emptyFilter: ['There are no data for this period and rank.', 'В этом периоде и ранге нет данных.'],
  differentHeroes: ['Select two different heroes.', 'Выберите двух разных героев.'],
  higherWinRate: ['{0} has a {1} percentage point lead.', 'Винрейт {0} выше на {1} п. п.'],
};

/** @typedef {keyof typeof messages} TextKey */
export const languageEvents = new EventTarget();
export let language = 'en';

/** @param {unknown} value @returns {value is TextKey} */
export function isTextKey(value) {
  return typeof value === 'string' && Object.hasOwn(messages, value);
}

/** @param {'en'|'ru'} value */
export function setLanguage(value) {
  if (language === value) return;
  language = value;
  languageEvents.dispatchEvent(new Event('change'));
}

/** @param {TextKey} key @param {...(string|number)} values */
export function t(key, ...values) {
  return messages[key][language === 'ru' ? 1 : 0].replace(/\{(\d+)\}/g, (_match, index) => String(values[Number(index)] ?? ''));
}
