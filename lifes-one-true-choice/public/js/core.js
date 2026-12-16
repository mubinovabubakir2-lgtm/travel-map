// =========================================================
//  Life’s One True Choice — core: API, state, theme, i18n bridge, UI kit
// =========================================================

import { translate, localeOf, SEASON_EMOJI, monthSeason } from './i18n.js';

export { SEASON_EMOJI, monthSeason };

/* ---------------- API ---------------- */
export const api = {
  async request(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin'
    });
    let data = null;
    try { data = await res.json(); } catch { /* no body */ }
    if (!res.ok) {
      const err = new Error(data?.error || t('common.error'));
      err.status = res.status;
      err.code = data?.code;
      throw err;
    }
    return data;
  },
  get: (url) => api.request('GET', url),
  post: (url, body) => api.request('POST', url, body),
  patch: (url, body) => api.request('PATCH', url, body),
  del: (url) => api.request('DELETE', url)
};

/* ---------------- storage ---------------- */
export const store = {
  get(key, fallback = null) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } },
  json(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
};

const valid = (value, list, fallback) => (list.includes(value) ? value : fallback);

export const state = {
  user: null,
  lang: valid(store.get('tm_lang', 'uz'), ['uz', 'ru', 'en'], 'uz'),
  theme: valid(store.get('tm_theme', 'auto'), ['light', 'dark', 'auto'], 'auto'),
  season: valid(store.get('tm_season', 'auto'), ['spring', 'summer', 'autumn', 'winter', 'auto'], 'auto'),
  currency: store.get('tm_currency', 'USD'),
  geo: null,
  rates: null,
  ratesSource: null,
  ratesAt: 0,
  currencies: [],
  cities: [],
  favorites: new Set(),
  favoritesReady: false
};

export const t = (key, vars) => translate(key, state.lang, vars);
export const tx = (obj) => obj?.[state.lang] ?? obj?.uz ?? '';
export const locale = () => localeOf(state.lang);

const SUFFIX = { uz: '_uz', ru: '_ru', en: '_en' };
export function L(obj, base = 'name') {
  if (!obj) return '';
  if (state.lang === 'uz') return obj[base] || obj[base + '_uz'] || '';
  return obj[base + SUFFIX[state.lang]] || obj[base] || obj[base + '_uz'] || '';
}
export function Ldesc(obj) {
  if (!obj) return '';
  if (state.lang === 'uz') return obj.description_uz || obj.description || '';
  return obj['description_' + state.lang] || obj.description_en || obj.description_uz || obj.description || '';
}

/* ---------------- preferences ---------------- */
export function effectiveSeason() {
  return state.season === 'auto' ? monthSeason(new Date(), state.geo?.lat ?? 41.3) : state.season;
}
export function effectiveTheme() {
  if (state.theme !== 'auto') return state.theme;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyPrefs() {
  const season = effectiveSeason();
  const theme = effectiveTheme();
  document.documentElement.dataset.season = season;
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = state.lang;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#0e7c74';
  const orb = document.getElementById('seasonOrb');
  if (orb) orb.textContent = SEASON_EMOJI[effectiveSeason()];
  return { season, theme };
}

async function syncPref(key, value) {
  if (!state.user) return;
  try { await api.patch('/api/me', { [key]: value }); } catch { /* non-critical */ }
}

export function setLang(lang) {
  if (!['uz', 'ru', 'en'].includes(lang)) return;
  state.lang = lang;
  store.set('tm_lang', lang);
  applyPrefs();
  syncPref('language', lang);
  document.dispatchEvent(new CustomEvent('tm:lang', { detail: lang }));
}

export function setTheme(theme) {
  if (!['light', 'dark', 'auto'].includes(theme)) return;
  state.theme = theme;
  store.set('tm_theme', theme);
  applyPrefs();
  syncPref('theme', theme);
  document.dispatchEvent(new CustomEvent('tm:theme', { detail: theme }));
}

export function setSeason(season) {
  if (!['spring', 'summer', 'autumn', 'winter', 'auto'].includes(season)) return;
  state.season = season;
  store.set('tm_season', season);
  applyPrefs();
  syncPref('season', season);
  document.dispatchEvent(new CustomEvent('tm:season', { detail: season }));
}

export function setCurrency(code) {
  state.currency = code;
  store.set('tm_currency', code);
  syncPref('currency', code);
  document.dispatchEvent(new CustomEvent('tm:currency', { detail: code }));
}

/* ---------------- formatting ---------------- */
export const fmtNum = (n, opts = {}) => Number(n || 0).toLocaleString(locale(), opts);

export function money(amount, currency = state.currency, opts = {}) {
  const num = Number(amount) || 0;
  const zero = ['UZS', 'JPY', 'KRW', 'PYG', 'VND'].includes(currency);
  try {
    return num.toLocaleString(locale(), {
      style: 'currency', currency,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: zero ? 0 : (opts.decimals ?? 2),
      minimumFractionDigits: 0
    });
  } catch {
    return `${fmtNum(num, { maximumFractionDigits: 2 })} ${currency}`;
  }
}

const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const UZ_MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const UZ_WEEKDAYS = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];

function asDate(value) {
  if (value instanceof Date) return value;
  if (!value) return null;
  const d = new Date(String(value).length <= 10 ? value + 'T12:00:00' : value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function dateFmt(value, style = 'medium') {
  const d = asDate(value);
  if (!d) return '—';
  if (state.lang === 'uz') {
    const month = style === 'long' ? UZ_MONTHS[d.getMonth()] : UZ_MONTHS_SHORT[d.getMonth()];
    return `${d.getDate()}-${month}, ${d.getFullYear()}`;
  }
  const month = style === 'medium' ? 'short' : style;
  return d.toLocaleDateString(locale(), { day: 'numeric', month, year: 'numeric' });
}

export function shortDate(value) {
  const d = asDate(value);
  if (!d) return '—';
  if (state.lang === 'uz') return `${d.getDate()}-${UZ_MONTHS_SHORT[d.getMonth()]}`;
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

export function weekdayShort(value) {
  const d = asDate(value);
  if (!d) return '—';
  if (state.lang === 'uz') return UZ_WEEKDAYS[d.getDay()];
  return d.toLocaleDateString(locale(), { weekday: 'short' });
}

export function monthDay(value, { long = false } = {}) {
  const d = asDate(value);
  if (!d) return '—';
  if (state.lang === 'uz') return `${d.getDate()}-${long ? UZ_MONTHS[d.getMonth()] : UZ_MONTHS_SHORT[d.getMonth()]}`;
  return d.toLocaleDateString(locale(), { day: 'numeric', month: long ? 'long' : 'short' });
}

export function timeFmt(value, { seconds = false } = {}) {
  const d = asDate(value);
  if (!d) return '—';
  return d.toLocaleTimeString(locale(), {
    hour: '2-digit', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), hour12: false
  });
}

export function timeAgo(value) {
  const d = new Date(String(value).replace(' ', 'T') + 'Z');
  const diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (diff < 60) return t('time.now');
  if (diff < 3600) return t('time.minAgo', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('time.hourAgo', { n: Math.floor(diff / 3600) });
  return t('time.dayAgo', { n: Math.floor(diff / 86400) });
}

export const escapeHTML = (str) => String(str ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

/* ---------------- icons ---------------- */
const ICONS = {
  hammer: '<path d="m15 12-8.4 8.4a2.1 2.1 0 0 1-3-3L12 9"/><path d="m18 15 4-4M21.5 11.5l-1.9-1.9a2 2 0 0 1-.6-1.4V7l-2.3-2.3A6 6 0 0 0 12.5 3H9l.9.8A6.2 6.2 0 0 1 12 8.4V10l2 2h1.2a2 2 0 0 1 1.4.6l1.9 1.9"/>',
  map: '<path d="M14.1 5.6a2 2 0 0 0 1.8 0l3.6-1.8A1 1 0 0 1 21 4.6v12.8a1 1 0 0 1-.6.9l-4.5 2.3a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0l-3.7 1.8A1 1 0 0 1 3 19.4V6.6a1 1 0 0 1 .6-.9l4.5-2.3a2 2 0 0 1 1.8 0z"/><path d="M15 5.8v15M9 3.2v15"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
  lifebuoy: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="m4.9 4.9 4.3 4.3M14.8 14.8l4.3 4.3M14.8 9.2l4.3-4.3M9.2 14.8l-4.3 4.3"/>',
  suitcase: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  cloudSun: '<path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 12.7A4 4 0 0 0 10 8.5M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.7 8.9a1 1 0 0 1-.6 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.2 1.2 0 0 1 1.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  palette: '<path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.7-1.7h2c3 0 5.5-2.5 5.5-5.5C22 6 17.5 2 12 2Z"/><circle cx="13.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".6" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".6" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".6" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  star: '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7 12.8 12.8 0 0 0 .7 2.8 2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4 12.8 12.8 0 0 0 2.8.7 2 2 0 0 1 1.7 2Z"/>',
  navigation: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
  translate: '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4A6 6 0 1 1 10.3 18M7 6h1v4M16.7 13.9l.7.7-2.8 2.8"/>',
  ruler: '<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0L2.7 16.7a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4Z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
  wifi: '<path d="M12 20h.01M2 8.8a15 15 0 0 1 20 0M5 12.9a10 10 0 0 1 14 0M8.5 16.4a5 5 0 0 1 7 0"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.8a2 2 0 0 0-.6-1.4L18 5"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  hospital: '<path d="M12 6v4M14 8h-4M3 21h18M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17"/>',
  bank: '<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M12 3 2 8h20L12 3Z"/>',
  parking: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  train: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16M12 3v8M8 19l-2 3M18 22l-2-3M8 15h.01M16 15h.01"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7.1M19.1 4.9a10 10 0 0 1 0 14.1"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  filter: '<polygon points="22 3 2 3 10 12.5 10 19 14 21 14 12.5 22 3"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-9 5.7a2 2 0 0 1-2 0L2 7"/>',
  alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  thermometer: '<path d="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>',
  wind: '<path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5S12.5 5.5 12 3c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7Z"/>',
  sunrise: '<path d="M12 2v8M4.9 10.9l1.4 1.4M2 18h2M20 18h2M19.1 10.9l-1.4 1.4M22 22H2M8 6l4-4 4 4M16 18a4 4 0 0 0-8 0"/>',
  sunset: '<path d="M12 10V2M4.9 10.9l1.4 1.4M2 18h2M20 18h2M19.1 10.9l-1.4 1.4M22 22H2M16 6l-4 4-4-4M16 18a4 4 0 0 0-8 0"/>',
  umbrella: '<path d="M22 12a10 10 0 0 0-20 0M12 12v7a2 2 0 0 0 4 0"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3a2 2 0 0 0-3 0L6 21"/>',
  thumbsUp: '<path d="M7 10v12M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9Z"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  imageOff: '<path d="M2 2l20 20M10.4 10.4a2 2 0 0 0 2.8 2.8M21 15l-3-3M3 3h18a1 1 0 0 1 1 1v14M3 21h14"/>',
  cube: '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
  headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18M17 3v18M3 7.5h4M3 12h18M3 16.5h4M17 7.5h4M17 16.5h4"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  skipForward: '<polygon points="5 4 15 12 5 20 5 4"/><path d="M19 5v14"/>',
  skipBack: '<polygon points="19 20 9 12 19 4 19 20"/><path d="M5 19V5"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><path d="M20.2 12c0 1.7-3.7 3-8.2 3s-8.2-1.3-8.2-3 3.7-3 8.2-3 8.2 1.3 8.2 3Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'
};

export function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export const TYPE_EMOJI = {
  ancient: '🏛️', landmark: '🗼', museum: '🖼️', nature: '🏔️', beach: '🏖️',
  religious: '🕌', city: '🌆', shop: '🛍️', market: '🛍️'
};

export const CAT_EMOJI = {
  shop: '🛒', hotel: '🏨', restaurant: '🍽️', gas: '⛽', pharmacy: '💊',
  hospital: '🏥', bank: '🏦', parking: '🅿️', airport: '✈️', station: '🚇',
  wifi: '📶', tour: '🧭'
};

export const CAT_ICON_NAME = {
  shop: 'wallet', hotel: 'bed', restaurant: 'utensils', gas: 'fuel', pharmacy: 'pill',
  hospital: 'hospital', bank: 'bank', parking: 'parking', airport: 'plane',
  station: 'train', wifi: 'wifi', tour: 'compass'
};

export const CATEGORY_LIST = ['shop', 'hotel', 'restaurant', 'gas', 'pharmacy', 'hospital', 'bank', 'parking', 'airport', 'station', 'wifi', 'tour'];
export const TYPE_LIST = ['ancient', 'landmark', 'museum', 'nature', 'beach', 'religious', 'city', 'shop'];
export const typeLabel = (type) => (['ancient', 'landmark', 'museum', 'nature', 'beach', 'religious', 'city', 'shop'].includes(type) ? t('type.' + type) : type);
export const catLabel = (cat) => (CATEGORY_LIST.includes(cat) ? t('cat.' + cat) : cat);

/* ---------------- UI: toast ---------------- */
export function toast(message, type = '') {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'ok' ? 'checkCircle' : 'info')}<span>${escapeHTML(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s, transform .25s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/* ---------------- UI: modal ---------------- */
let modalZ = 90;
const openStack = [];

export function openModal({ title = '', body = '', size = '', footer = '', onMount, onClose, closable = true } = {}) {
  const root = document.getElementById('modalRoot');
  const wrap = document.createElement('div');
  wrap.className = 'modal-root open';
  wrap.style.zIndex = String(modalZ++);
  wrap.innerHTML = `
    <div class="modal-backdrop" data-close></div>
    <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}">
      ${title ? `<div class="modal-head"><h3>${escapeHTML(title)}</h3>${closable ? '<button class="modal-close" data-close aria-label="close"></button>' : ''}</div>` : ''}
      <div class="modal-body"></div>
      ${footer ? `<div class="modal-foot" style="padding:0 18px 18px">${footer}</div>` : ''}
    </div>`;
  const bodyEl = wrap.querySelector('.modal-body');
  const closeBtn = wrap.querySelector('.modal-close');
  if (closeBtn) closeBtn.innerHTML = icon('x');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body instanceof Node) bodyEl.appendChild(body);

  const api_ = { el: wrap, body: bodyEl, close };
  function close() {
    if (!wrap.isConnected) return;
    wrap.remove();
    const idx = openStack.indexOf(api_);
    if (idx >= 0) openStack.splice(idx, 1);
    if (!openStack.length) document.body.style.overflow = '';
    onClose?.();
  }
  wrap.addEventListener('click', (e) => {
    if (closable && e.target.closest('[data-close]')) close();
  });
  root.appendChild(wrap);
  document.body.style.overflow = 'hidden';
  openStack.push(api_);
  onMount?.(bodyEl, api_);
  return api_;
}

export function closeTopModal() {
  openStack[openStack.length - 1]?.close();
}

export function confirmDialog({ title, message, confirmText, danger = false }) {
  return new Promise((resolve) => {
    const modal = openModal({
      title: title || t('common.confirm'),
      size: 'slim',
      body: `<p style="font-size:13px;line-height:1.6;color:var(--muted)">${escapeHTML(message)}</p>`,
      footer: `<div class="row" style="justify-content:flex-end">
        <button class="btn btn-ghost" data-cancel>${t('common.cancel')}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm>${escapeHTML(confirmText || t('common.confirm'))}</button>
      </div>`,
      onMount(el, m) {
        const finish = (value) => { resolve(value); m.close(); };
        m.el.querySelector('[data-cancel]').onclick = () => finish(false);
        m.el.querySelector('[data-confirm]').onclick = () => finish(true);
      },
      onClose: () => resolve(false)
    });
    return modal;
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeTopModal();
});

/* ---------------- UI: covers / cards pieces ---------------- */
const hashHue = (str) => {
  let h = 0;
  for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) % 360;
  return h;
};

export const hueOf = (item) => item?.hue ?? hashHue(item?.name || item?.city || 'travel');

export function coverHTML(item, { fav = false, favorite = false, price = '', badge = '' } = {}) {
  const hue = hueOf(item);
  const emoji = TYPE_EMOJI[item.type] || CAT_EMOJI[item.category] || '📍';
  const image = item.image_url
    ? `<img class="cover-img" src="${escapeHTML(item.image_url)}" alt="${escapeHTML(L(item))}" loading="lazy" onerror="this.remove()" />`
    : '';
  return `
    <div class="cover" style="--hue:${hue}">
      ${image}
      <span class="cover-emoji">${emoji}</span>
      ${badge ? `<span class="cover-tag badge">${escapeHTML(badge)}</span>` : ''}
      ${fav ? `<button class="cover-fav ${favorite ? 'on' : ''}" data-fav="${item.id}" aria-label="save">${icon('heart')}</button>` : ''}
      <div class="cover-foot">
        <span class="rating">${icon('star')} ${Number(item.rating || 4.5).toFixed(1)} <span class="count">(${fmtNum(item.reviews_count || 0)})</span></span>
        ${price ? `<span class="cover-price">${escapeHTML(price)}</span>` : ''}
      </div>
    </div>`;
}

export function starsHTML(rating, size = 13) {
  const full = Math.round(Number(rating) || 0);
  let out = '<span class="stars" style="display:inline-flex;gap:1px">';
  for (let i = 1; i <= 5; i++) {
    out += `<svg viewBox="0 0 24 24" style="width:${size}px;height:${size}px;fill:${i <= full ? 'var(--accent)' : 'var(--border-strong)'};stroke:none"><polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/></svg>`;
  }
  return out + '</span>';
}

/* ---------------- geolocation ---------------- */
export function getPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('geolocation-unsupported'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.geo = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        resolve(state.geo);
      },
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000, ...options }
    );
  });
}

/* ---------------- rates ---------------- */
export async function loadRates(force = false) {
  if (!force && state.rates && Date.now() - state.ratesAt < 600_000) return state.rates;
  const res = await fetch('/api/currency/rates').then((r) => r.json());
  state.rates = res.rates;
  state.ratesSource = res.source;
  state.ratesAt = Date.now();
  if (res.currencies) state.currencies = res.currencies;
  return state.rates;
}

export function convert(amount, from, to) {
  if (!state.rates) return Number(amount) || 0;
  const f = state.rates[from];
  const tg = state.rates[to];
  if (!f || !tg) return Number(amount) || 0;
  return (Number(amount) / f) * tg;
}

/* ---------------- misc ---------------- */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(t('toast.copied'), 'ok');
}

export function shareOrCopy({ title, text, url }) {
  if (navigator.share) {
    navigator.share({ title, text, url }).catch(() => {});
  } else {
    copyText(text ? `${text}\n${url || ''}` : url);
  }
}

export const debounce = (fn, delay = 280) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

export const NAV = [
  { route: 'explore', icon: 'sparkles', key: 'nav.explore' },
  { route: 'map', icon: 'map', key: 'nav.map' },
  { route: 'tour3d', icon: 'cube', key: 'nav.tour3d' },
  { route: 'crafts', icon: 'hammer', key: 'nav.crafts' },
  { route: 'nearby', icon: 'compass', key: 'nav.nearby' },
  { route: 'help', icon: 'lifebuoy', key: 'nav.help' },
  { route: 'travel', icon: 'suitcase', key: 'nav.travel' },
  { route: 'weather', icon: 'cloudSun', key: 'nav.weather' },
  { route: 'safety', icon: 'shield', key: 'nav.safety' },
  { route: 'community', icon: 'users', key: 'nav.community' },
  { route: 'budget', icon: 'wallet', key: 'nav.budget' },
  { route: 'profile', icon: 'user', key: 'nav.profile' }
];

export const BOTTOM_NAV = ['explore', 'map', 'tour3d', 'travel', 'profile'];
