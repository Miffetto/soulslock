import { isTextKey, language, languageEvents, setLanguage, t } from './i18n.mjs';
import { parsePlayer } from './player-id.mjs';

const languageCookie = 'soulslock_language';
const noticeCookie = 'soulslock_cookie_notice';
const cookiePath = new URL('./', import.meta.url).pathname;
const selector = document.querySelector('#site-language');
const notice = document.querySelector('#cookie-notice');
const login = document.querySelector('#steam-login');
const logout = document.querySelector('#steam-logout');
export const sessionEvents = new EventTarget();
/** @type {string|null} */
export let sessionAccount = null;

/** @param {string} name */
function cookie(name) {
  return document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

/** @param {string} name */
function preference(name) {
  const saved = cookie(name);
  if (saved !== undefined) return saved;
  try { return localStorage.getItem(name); } catch { return null; }
}

/** @param {string} name @param {string} value */
function savePreference(name, value) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=${cookiePath}; Max-Age=31536000; SameSite=Lax${secure}`;
  try { localStorage.setItem(name, value); } catch { /* The preference cookie remains available. */ }
}

function translate() {
  document.documentElement.lang = language;
  document.title = `${t(document.body.dataset.page === 'heroes' ? 'heroStats' : 'findPlayer')} · Soulslock`;
  for (const element of document.querySelectorAll('[data-i18n], [data-label], [data-placeholder]')) {
    const text = element.getAttribute('data-i18n');
    const label = element.getAttribute('data-label');
    const placeholder = element.getAttribute('data-placeholder');
    if (isTextKey(text)) element.textContent = t(text);
    if (isTextKey(label)) element.setAttribute('aria-label', t(label));
    if (isTextKey(placeholder)) element.setAttribute('placeholder', t(placeholder));
  }
  if (selector instanceof HTMLSelectElement) selector.value = language;
}

function syncPreferences() {
  setLanguage(preference(languageCookie) === 'ru' ? 'ru' : 'en');
  if (notice instanceof HTMLElement) notice.hidden = preference(noticeCookie) === '1';
}

languageEvents.addEventListener('change', translate);
syncPreferences();
translate();
if (selector instanceof HTMLSelectElement) selector.addEventListener('change', () => {
  const next = selector.value === 'ru' ? 'ru' : 'en';
  savePreference(languageCookie, next);
  setLanguage(next);
});
document.querySelector('#cookie-acknowledge')?.addEventListener('click', () => {
  savePreference(noticeCookie, '1');
  if (notice instanceof HTMLElement) notice.hidden = true;
});
window.addEventListener('storage', event => {
  if (event.key === languageCookie || event.key === noticeCookie || event.key === null) syncPreferences();
});
window.addEventListener('pageshow', syncPreferences);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncPreferences();
});

async function updateSession() {
  if (!(login instanceof HTMLAnchorElement) || !(logout instanceof HTMLButtonElement) || location.hostname.endsWith('.github.io')) return;
  try {
    const response = await fetch(new URL('./api/session', import.meta.url), { signal: AbortSignal.timeout(5000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    /** @type {unknown} */
    const session = await response.json();
    if (!session || typeof session !== 'object' || !('enabled' in session) || session.enabled !== true) return;
    login.hidden = false;
    if (!('account' in session) || typeof session.account !== 'string') return;
    const identity = parsePlayer(session.account);
    if (identity?.type !== 'account' || identity.value !== session.account) return;
    sessionAccount = identity.value;
    login.setAttribute('data-i18n', 'myProfile');
    login.textContent = t('myProfile');
    login.href = `./?player=${sessionAccount}`;
    logout.hidden = false;
    sessionEvents.dispatchEvent(new Event('change'));
  } catch {
    // Public pages can continue without an authentication service.
  }
}

if (logout instanceof HTMLButtonElement) logout.addEventListener('click', async () => {
  logout.disabled = true;
  try {
    const response = await fetch(new URL('./auth/logout', import.meta.url), { method: 'POST', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Sign-out failed');
    location.reload();
  } catch {
    logout.disabled = false;
    sessionEvents.dispatchEvent(new Event('logout-error'));
  }
});
void updateSession();
