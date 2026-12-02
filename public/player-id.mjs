const steamBase = 76561197960265728n;
const maxAccount = 4294967295n;

/** @param {string} value */
export function accountFromSteam64(value) {
  if (!/^\d{17}$/.test(value)) return null;
  const account = BigInt(value) - steamBase;
  return account > 0n && account <= maxAccount ? String(account) : null;
}

/** @param {string} value */
function account32(value) {
  return /^\d{1,10}$/.test(value) && BigInt(value) > 0n && BigInt(value) <= maxAccount ? String(BigInt(value)) : null;
}

/** @param {string} value */
export function steam64FromAccount(value) {
  if (!account32(value)) throw new RangeError('Invalid account ID');
  return String(steamBase + BigInt(value));
}

/** @param {string} value @returns {{type:'account'|'vanity', value:string}|null} */
export function parsePlayer(value) {
  const input = value.trim();
  if (input.length > 200) return null;
  const numeric = account32(input) ?? accountFromSteam64(input) ?? account32(/^\[U:1:(\d{1,10})\]$/i.exec(input)?.[1] ?? '');
  if (numeric) return { type: 'account', value: numeric };
  try {
    const url = new URL(/^steamcommunity\.com\//i.test(input) ? `https://${input}` : input);
    if (!['https:', 'http:'].includes(url.protocol) || url.hostname !== 'steamcommunity.com' || url.port || url.username || url.password) return null;
    const profile = /^\/profiles\/(\d{17})\/?$/.exec(url.pathname);
    if (profile) {
      const account = accountFromSteam64(profile[1]);
      return account ? { type: 'account', value: account } : null;
    }
    const vanity = /^\/id\/([a-z0-9_-]{1,64})\/?$/i.exec(url.pathname);
    return vanity ? { type: 'vanity', value: vanity[1].toLowerCase() } : null;
  } catch {
    return null;
  }
}
