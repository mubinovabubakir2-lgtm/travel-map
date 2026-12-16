// =========================================================
//  Life’s One True Choice — Help: currency, translator, phrases, time,
//  distance and the AI travel assistant
// =========================================================

import {
  api, state, t, tx, icon, escapeHTML, toast, loadRates, convert, money,
  fmtNum, locale, copyText, debounce, L, TYPE_EMOJI, CAT_EMOJI, store, timeFmt
} from '../core.js';
import { emptyState } from '../components.js';
import { localeOf } from '../i18n.js';

const LANGS = [
  { code: 'uz', label: 'O‘zbekcha' },
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' }
];

const TABS = [
  { key: 'currency', icon: 'coins', label: 'help.tab.currency' },
  { key: 'translate', icon: 'translate', label: 'help.tab.translate' },
  { key: 'phrases', icon: 'message', label: 'help.tab.phrases' },
  { key: 'time', icon: 'clock', label: 'help.tab.time' },
  { key: 'distance', icon: 'ruler', label: 'help.tab.distance' },
  { key: 'ai', icon: 'sparkles', label: 'help.tab.ai' }
];

const PHRASE_CATS = {
  greeting: { uz: 'Salomlashish', ru: 'Приветствие', en: 'Greetings' },
  transport: { uz: 'Transport', ru: 'Транспорт', en: 'Transport' },
  hotel: { uz: 'Mehmonxona', ru: 'Отель', en: 'Hotel' },
  food: { uz: 'Ovqat', ru: 'Еда', en: 'Food' },
  emergency: { uz: 'Favqulodda', ru: 'Экстренно', en: 'Emergency' },
  shopping: { uz: 'Xarid', ru: 'Покупки', en: 'Shopping' }
};

let activeTab = store.get('tm_help_tab', 'currency');
if (!TABS.some((tab) => tab.key === activeTab)) activeTab = 'currency';
let tabCleanup = null;
let helpSeq = 0;
let aiHistory = [];

function speak(text, lang) {
  if (!('speechSynthesis' in window)) {
    toast(t('common.error'), 'error');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = localeOf(lang);
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  } catch {
    toast(t('common.error'), 'error');
  }
}

function languageOptions(selected) {
  return LANGS.map((l) => `<option value="${l.code}" ${l.code === selected ? 'selected' : ''}>${l.label}</option>`).join('');
}

function sourceBadge() {
  const live = state.ratesSource === 'live';
  return `<span class="badge ${live ? 'ok' : ''}">${live ? t('help.currency.live') : t('help.currency.fallback')}</span>`;
}

export async function renderHelp(view) {
  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('help.eyebrow')}</span>
          <h1>${t('help.title')}</h1>
          <p>${t('help.subtitle')}</p>
        </div>
      </div>
      <div class="tabs" id="helpTabs">
        ${TABS.map((tab) => `<button class="tab ${tab.key === activeTab ? 'active' : ''}" data-tab="${tab.key}">${icon(tab.icon)} ${t(tab.label)}</button>`).join('')}
      </div>
      <div id="helpBody" class="mt-3"></div>
    </div>`;

  const tabsEl = view.querySelector('#helpTabs');
  const bodyEl = view.querySelector('#helpBody');

  tabsEl.querySelectorAll('svg')?.forEach((svg) => { svg.style.width = '14px'; svg.style.height = '14px'; });

  const mount = async () => {
    const my = ++helpSeq;
    tabCleanup?.();
    tabCleanup = null;
    store.set('tm_help_tab', activeTab);
    tabsEl.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === activeTab));
    bodyEl.innerHTML = `<div class="tool-grid"><div class="card tool-card"><div class="skeleton" style="height:220px"></div></div><div class="card tool-card"><div class="skeleton" style="height:220px"></div></div></div>`;
    try {
      if (activeTab === 'currency') await renderCurrency(bodyEl, () => my === helpSeq);
      else if (activeTab === 'translate') await renderTranslate(bodyEl, () => my === helpSeq);
      else if (activeTab === 'phrases') await renderPhrases(bodyEl, () => my === helpSeq);
      else if (activeTab === 'time') await renderTime(bodyEl, () => my === helpSeq);
      else if (activeTab === 'distance') await renderDistance(bodyEl, () => my === helpSeq);
      else await renderAi(bodyEl, () => my === helpSeq);
    } catch (err) {
      if (my !== helpSeq) return;
      bodyEl.innerHTML = emptyState('🧰', t('common.error'), err.message);
    }
  };

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn || btn.dataset.tab === activeTab) return;
    activeTab = btn.dataset.tab;
    mount();
  });

  window.__tmCleanup = () => {
    helpSeq++;
    tabCleanup?.();
    tabCleanup = null;
  };

  await mount();
}

/* ---------------------------------------------------------
   CURRENCY
--------------------------------------------------------- */
async function renderCurrency(host, alive) {
  host.innerHTML = `<div class="tool-grid"><div class="card tool-card"><div class="skeleton" style="height:240px"></div></div><div class="card tool-card"><div class="skeleton" style="height:240px"></div></div></div>`;
  try {
    await loadRates();
  } catch {
    if (alive()) host.innerHTML = emptyState('💱', t('help.currency.error'), t('toast.offline'));
    return;
  }
  if (!alive()) return;

  const list = state.currencies.length
    ? state.currencies
    : Object.keys(state.rates || {}).sort().map((code) => ({ code, symbol: '' }));

  const from = list.some((c) => c.code === state.currency) ? state.currency : 'USD';
  const to = from === 'UZS' ? 'USD' : 'UZS';
  const options = (selected) => list.map((c) => `<option value="${c.code}" ${c.code === selected ? 'selected' : ''}>${c.code}${c.symbol ? ` · ${c.symbol}` : ''}</option>`).join('');

  host.innerHTML = `
    <div class="tool-grid">
      <div class="card tool-card">
        <h3>${t('help.currency.title')}</h3>
        <p class="hint">${t('help.currency.desc')}</p>
        <label class="field">
          <span class="label">${t('common.amount')}</span>
          <input class="input" id="curAmount" type="number" min="0" step="any" value="100" inputmode="decimal" />
        </label>
        <div class="money-row mt-2">
          <label class="field"><span class="label">${t('common.from')}</span><select class="select" id="curFrom">${options(from)}</select></label>
          <button class="swap-btn" id="curSwap" title="${t('common.swap')}">${icon('refresh')}</button>
          <label class="field"><span class="label">${t('common.to')}</span><select class="select" id="curTo">${options(to)}</select></label>
        </div>
        <div class="result-box mt-2">
          <div class="big" id="curBig">—</div>
          <small id="curRate"></small>
        </div>
        <div class="row mt-2" style="justify-content:space-between">
          ${sourceBadge()}
          <span class="tiny muted" id="curUpdated"></span>
        </div>
      </div>
      <div class="card tool-card">
        <h3>${t('help.currency.rate')}</h3>
        <p class="hint">${t('help.currency.live')}</p>
        <div id="curQuick" class="stack" style="gap:0"></div>
        <div class="demo-hint mt-3">
          <span>💡</span>
          <div>${t('help.currency.desc')}</div>
        </div>
      </div>
    </div>`;

  const amountEl = host.querySelector('#curAmount');
  const fromEl = host.querySelector('#curFrom');
  const toEl = host.querySelector('#curTo');
  const bigEl = host.querySelector('#curBig');
  const rateEl = host.querySelector('#curRate');
  const quickEl = host.querySelector('#curQuick');
  const updatedEl = host.querySelector('#curUpdated');

  const calc = () => {
    const amount = Math.max(0, Number(amountEl.value) || 0);
    const f = fromEl.value;
    const to = toEl.value;
    const rate = state.rates?.[f] ? state.rates[to] / state.rates[f] : 0;
    const result = convert(amount, f, to);
    bigEl.textContent = money(result, to);
    rateEl.textContent = `1 ${f} = ${fmtNum(rate, { maximumFractionDigits: 4 })} ${to}`;
    quickEl.innerHTML = [1, 10, 100, 1000].map((n) => `
      <div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border);gap:8px">
        <span class="small muted">${money(n, f)}</span>
        <strong class="small" style="font-variant-numeric:tabular-nums">${money(convert(n, f, to), to)}</strong>
      </div>`).join('');
    updatedEl.textContent = state.ratesAt ? timeFmt(state.ratesAt) : '';
  };

  amountEl.addEventListener('input', calc);
  fromEl.addEventListener('change', calc);
  toEl.addEventListener('change', calc);
  host.querySelector('#curSwap').addEventListener('click', () => {
    const a = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = a;
    calc();
  });
  calc();
}

/* ---------------------------------------------------------
   TRANSLATOR
--------------------------------------------------------- */
async function renderTranslate(host, alive) {
  if (!alive()) return;
  const from = state.lang;
  let to = from === 'en' ? 'uz' : 'en';

  host.innerHTML = `
    <div class="tool-grid">
      <div class="card tool-card">
        <h3>${t('help.translate.title')}</h3>
        <p class="hint">${t('help.translate.desc')}</p>
        <div class="form-grid">
          <label class="field"><span class="label">${t('common.from')}</span><select class="select" id="trFrom">${languageOptions(from)}</select></label>
          <label class="field"><span class="label">${t('common.to')}</span><select class="select" id="trTo">${languageOptions(to)}</select></label>
        </div>
        <div class="row mt-2" style="align-items:stretch">
          <textarea class="textarea" id="trText" maxlength="500" placeholder="${t('help.translate.placeholder')}" style="flex:1;min-width:0"></textarea>
          <button class="swap-btn" id="trSwap" title="${t('common.swap')}" style="align-self:flex-start">${icon('refresh')}</button>
        </div>
        <div class="row mt-2" style="justify-content:space-between">
          <span class="tiny muted"><span id="trCount">0</span>/500</span>
          <button class="btn btn-primary" id="trBtn">${icon('translate')} ${t('help.translate.btn')}</button>
        </div>
        <div id="trResult" class="mt-2"></div>
      </div>
      <div class="card tool-card">
        <h3>${t('help.tab.phrases')}</h3>
        <p class="hint">${t('help.phrases.desc')}</p>
        <div class="stack" style="gap:8px">
          ${['greeting', 'transport', 'hotel', 'food', 'emergency', 'shopping'].map((cat) => `
            <div class="row" style="justify-content:space-between;padding:9px 11px;background:var(--surface-2);border-radius:10px">
              <span class="small">${tx(PHRASE_CATS[cat])}</span>
              <button class="btn btn-ghost btn-sm" data-goto-phrase="${cat}">${icon('arrowRight')}</button>
            </div>`).join('')}
        </div>
      </div>
    </div>`;

  const fromEl = host.querySelector('#trFrom');
  const toEl = host.querySelector('#trTo');
  const textEl = host.querySelector('#trText');
  const btn = host.querySelector('#trBtn');
  const outEl = host.querySelector('#trResult');
  const countEl = host.querySelector('#trCount');

  textEl.addEventListener('input', () => { countEl.textContent = textEl.value.length; });
  host.querySelector('#trSwap').addEventListener('click', () => {
    const a = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = a;
  });
  host.querySelectorAll('[data-goto-phrase]').forEach((b) => b.addEventListener('click', () => {
    document.querySelector('#helpTabs [data-tab="phrases"]')?.click();
  }));

  btn.addEventListener('click', async () => {
    const text = textEl.value.trim();
    if (!text) return toast(t('help.translate.empty'), 'error');
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>`;
    outEl.innerHTML = '';
    try {
      const res = await api.post('/api/translate', { text, from: fromEl.value, to: toEl.value });
      if (!alive()) return;
      outEl.innerHTML = `
        <div class="result-box" style="text-align:left">
          <div class="row" style="justify-content:space-between;margin-bottom:6px">
            <span class="badge primary">${fromEl.value.toUpperCase()} → ${toEl.value.toUpperCase()}</span>
            <span class="badge">${res.source === 'gemini' ? 'Gemini AI' : res.source === 'mymemory' ? 'MyMemory' : res.source === 'phrasebook' ? t('help.tab.phrases') : t('common.live')}</span>
          </div>
          <div style="font-size:16px;font-weight:600;line-height:1.55" id="trOutText">${escapeHTML(res.translation)}</div>
          <div class="row mt-2">
            <button class="btn btn-ghost btn-sm" data-copy="${escapeHTML(res.translation)}">${icon('copy')} ${t('common.copy')}</button>
            <button class="btn btn-ghost btn-sm" data-say="${escapeHTML(res.translation)}" data-lang="${toEl.value}">${icon('volume')} ${t('help.phrases.listen')}</button>
          </div>
        </div>`;
    } catch (err) {
      outEl.innerHTML = `<div class="badge danger" style="white-space:normal;line-height:1.5">${escapeHTML(err.message || t('help.translate.offline'))}</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = `${icon('translate')} ${t('help.translate.btn')}`;
    }
  });

  host.addEventListener('click', (e) => {
    const say = e.target.closest('[data-say]');
    if (say) speak(say.dataset.say, say.dataset.lang);
  });
}

/* ---------------------------------------------------------
   PHRASEBOOK
--------------------------------------------------------- */
async function renderPhrases(host, alive) {
  let phrases = [];
  try {
    const res = await api.get('/api/phrases');
    phrases = res.phrases;
  } catch (err) {
    if (alive()) host.innerHTML = emptyState('💬', t('common.error'), err.message);
    return;
  }
  if (!alive()) return;

  let category = 'all';
  let target = state.lang === 'en' ? 'uz' : 'en';
  const cats = ['all', ...new Set(phrases.map((p) => p.category))];

  host.innerHTML = `
    <div class="card tool-card">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div>
          <h3>${t('help.phrases.title')}</h3>
          <p class="hint">${t('help.phrases.desc')}</p>
        </div>
        <label class="field" style="width:170px">
          <span class="label">${t('help.phrases.target')}</span>
          <select class="select" id="phraseTarget">${languageOptions(target)}</select>
        </label>
      </div>
      <div class="chips mt-2" id="phraseCats">
        ${cats.map((c) => `<button class="chip ${c === category ? 'active' : ''}" data-cat="${c}">${c === 'all' ? t('common.all') : escapeHTML(tx(PHRASE_CATS[c]) || c)}</button>`).join('')}
      </div>
      <div class="card mt-2" id="phraseList" style="box-shadow:none;overflow:hidden"></div>
    </div>`;

  const listEl = host.querySelector('#phraseList');
  const targetEl = host.querySelector('#phraseTarget');
  const catsEl = host.querySelector('#phraseCats');

  const paint = () => {
    const rows = phrases.filter((p) => category === 'all' || p.category === category);
    listEl.innerHTML = rows.length ? rows.map((p) => {
      const src = p[state.lang] || p.en;
      const dst = p[target] || p.en;
      return `
        <div class="phrase-item">
          <div>
            <div class="dst">${escapeHTML(dst)}</div>
            <div class="src">${escapeHTML(src)}</div>
          </div>
          <button class="icon-btn plain" data-say="${escapeHTML(dst)}" data-lang="${target}" title="${t('help.phrases.listen')}">${icon('volume')}</button>
          <button class="icon-btn plain" data-copy="${escapeHTML(dst)}" title="${t('common.copy')}">${icon('copy')}</button>
        </div>`;
    }).join('') : emptyState('💬', t('common.noResults'));
  };

  catsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    category = btn.dataset.cat;
    catsEl.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('active', b.dataset.cat === category));
    paint();
  });
  targetEl.addEventListener('change', () => {
    target = targetEl.value;
    paint();
  });
  host.addEventListener('click', (e) => {
    const say = e.target.closest('[data-say]');
    if (say) speak(say.dataset.say, say.dataset.lang);
  });
  paint();
}

/* ---------------------------------------------------------
   WORLD CLOCK
--------------------------------------------------------- */
async function renderTime(host, alive) {
  let zones = [];
  try {
    const res = await api.get('/api/timezones');
    zones = res.zones;
  } catch (err) {
    if (alive()) host.innerHTML = emptyState('🕰️', t('common.error'), err.message);
    return;
  }
  if (!alive()) return;

  host.innerHTML = `
    <div class="tool-grid">
      <div class="card tool-card">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div><h3>${t('help.time.title')}</h3><p class="hint">${t('help.time.desc')}</p></div>
          <span class="badge ok">${icon('clock')} ${t('help.time.local')}</span>
        </div>
        <input class="input mb-2" id="tzSearch" type="search" placeholder="${t('common.search')}" />
        <div class="card" id="tzList" style="box-shadow:none;overflow:hidden">
          ${zones.map((z) => `
            <div class="tz-row" data-tz="${z.timezone}" data-search="${escapeHTML(`${L(z)} ${L(z, 'capital')} ${z.code} ${z.offset}`)}">
              <div class="flag">${z.flag || z.code}</div>
              <div style="min-width:0">
                <strong style="font-size:12.5px">${escapeHTML(L(z))}</strong>
                <small class="muted" style="display:block;font-size:10.5px">${escapeHTML(L(z, 'capital') || '')} · ${escapeHTML(z.offset || '')}</small>
              </div>
              <div class="time" style="display:grid;justify-items:end;line-height:1.2">
                <span data-clock>--:--:--</span>
                <small class="muted" style="font-size:10px" data-date></small>
              </div>
            </div>`).join('')}
        </div>
      </div>
      <div class="card tool-card">
        <h3>${t('help.time.title')}</h3>
        <p class="hint">${t('help.time.desc')}</p>
        <div class="stack">
          ${zones.slice(0, 6).map((z) => `<div class="row" style="justify-content:space-between;padding:9px 11px;background:var(--surface-2);border-radius:10px"><span class="small">${z.flag || ''} ${escapeHTML(L(z))}</span><strong class="small" data-clock-short="${z.timezone}">--:--</strong></div>`).join('')}
        </div>
      </div>
    </div>`;

  const rows = [...host.querySelectorAll('[data-tz]')];
  const formatters = new Map();
  const UZ_MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
  const UZ_WEEK = { Sun: 'Yak', Mon: 'Dush', Tue: 'Sesh', Wed: 'Chor', Thu: 'Pay', Fri: 'Jum', Sat: 'Shan' };
  const getFmt = (tz) => {
    if (!formatters.has(tz)) {
      formatters.set(tz, {
        time: new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
        short: new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }),
        dateEn: new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'numeric' }),
        date: new Intl.DateTimeFormat(locale(), { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' })
      });
    }
    return formatters.get(tz);
  };
  const dateLabel = (fmt, now) => {
    if (state.lang !== 'uz') return fmt.date.format(now);
    const parts = Object.fromEntries(fmt.dateEn.formatToParts(now).map((p) => [p.type, p.value]));
    const weekday = UZ_WEEK[parts.weekday] || parts.weekday;
    const month = UZ_MONTHS[Number(parts.month) - 1] || parts.month;
    return `${parts.day}-${month}, ${weekday}`;
  };

  const tick = () => {
    const now = new Date();
    rows.forEach((row) => {
      try {
        const fmt = getFmt(row.dataset.tz);
        row.querySelector('[data-clock]').textContent = fmt.time.format(now);
        row.querySelector('[data-date]').textContent = dateLabel(fmt, now);
      } catch { /* ignore */ }
    });
    host.querySelectorAll('[data-clock-short]').forEach((el) => {
      try { el.textContent = getFmt(el.dataset.clockShort).short.format(now); } catch { /* ignore */ }
    });
  };
  tick();
  const timer = setInterval(tick, 1000);
  tabCleanup = () => clearInterval(timer);

  host.querySelector('#tzSearch').addEventListener('input', debounce((e) => {
    const q = e.target.value.toLowerCase().trim();
    rows.forEach((row) => { row.style.display = row.dataset.search.toLowerCase().includes(q) ? '' : 'none'; });
  }, 120));
}

/* ---------------------------------------------------------
   DISTANCE
--------------------------------------------------------- */
function haversine(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function hoursText(hours) {
  const h = Math.floor(hours);
  const m = Math.max(0, Math.round((hours - h) * 60));
  return `${h} ${t('units.h')} ${m} ${t('common.min')}`;
}

async function renderDistance(host, alive) {
  let cities = state.cities;
  if (!cities?.length) {
    try {
      const res = await api.get('/api/cities');
      cities = res.cities;
      state.cities = cities;
    } catch {
      cities = [];
    }
  }
  if (!alive()) return;

  if (!cities.length) {
    host.innerHTML = emptyState('📏', t('common.error'));
    return;
  }

  const find = (name, index) => cities.find((c) => c.city.toLowerCase().includes(name)) || cities[index] || cities[0];
  let from = find('toshkent', 0);
  let to = find('samarqand', 1);

  host.innerHTML = `
    <div class="tool-grid">
      <div class="card tool-card">
        <h3>${t('help.distance.title')}</h3>
        <p class="hint">${t('help.distance.desc')}</p>
        <div class="form-grid">
          <label class="field"><span class="label">${t('common.from')}</span><select class="select" id="distFrom">${cities.map((c) => `<option value="${c.city}" ${c.city === from.city ? 'selected' : ''}>${escapeHTML(c.city)} ${c.country?.flag || ''}</option>`).join('')}</select></label>
          <label class="field"><span class="label">${t('common.to')}</span><select class="select" id="distTo">${cities.map((c) => `<option value="${c.city}" ${c.city === to.city ? 'selected' : ''}>${escapeHTML(c.city)} ${c.country?.flag || ''}</option>`).join('')}</select></label>
        </div>
        <div class="row mt-2">
          <button class="swap-btn" id="distSwap" title="${t('common.swap')}">${icon('refresh')}</button>
          <span class="small muted">${t('help.distance.result')}</span>
        </div>
        <div class="result-box mt-2">
          <div class="big" id="distBig">—</div>
          <small id="distBetween"></small>
        </div>
      </div>
      <div class="card tool-card">
        <h3>${t('help.distance.flight')}</h3>
        <div class="stack" id="distStats"></div>
      </div>
    </div>`;

  const fromEl = host.querySelector('#distFrom');
  const toEl = host.querySelector('#distTo');
  const bigEl = host.querySelector('#distBig');
  const betweenEl = host.querySelector('#distBetween');
  const statsEl = host.querySelector('#distStats');

  const calc = () => {
    from = cities.find((c) => c.city === fromEl.value) || from;
    to2 = cities.find((c) => c.city === toEl.value) || to;
    const km = haversine(from, to2);
    bigEl.textContent = `${fmtNum(km, { maximumFractionDigits: 0 })} ${t('common.km')}`;
    betweenEl.textContent = `${from.city} → ${to2.city}`;
    statsEl.innerHTML = `
      <div class="row" style="justify-content:space-between;padding:13px;background:var(--surface-2);border-radius:12px">
        <span class="small row">${icon('plane')} ${t('help.distance.flight')}</span>
        <strong>${hoursText(km / 800)}</strong>
      </div>
      <div class="row" style="justify-content:space-between;padding:13px;background:var(--surface-2);border-radius:12px">
        <span class="small row">${icon('route')} ${t('help.distance.drive')}</span>
        <strong>${hoursText(km / 80)}</strong>
      </div>
      <div class="row" style="justify-content:space-between;padding:13px;background:var(--surface-2);border-radius:12px">
        <span class="small row">${icon('mapPin')} ${t('help.distance.result')}</span>
        <strong>${fmtNum(km, { maximumFractionDigits: 1 })} ${t('common.km')}</strong>
      </div>`;
  };

  let to2 = to;
  fromEl.addEventListener('change', calc);
  toEl.addEventListener('change', calc);
  host.querySelector('#distSwap').addEventListener('click', () => {
    const a = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = a;
    calc();
  });
  calc();
}

/* ---------------------------------------------------------
   AI ASSISTANT
--------------------------------------------------------- */
async function renderAi(host, alive) {
  if (!aiHistory.length) {
    aiHistory.push({ role: 'bot', text: t('help.ai.welcome') });
  }

  host.innerHTML = `
    <div class="tool-grid" style="grid-template-columns:1.25fr .75fr">
      <div class="card tool-card" style="display:flex;flex-direction:column;min-height:520px">
        <div class="row" style="justify-content:space-between;margin-bottom:6px">
          <div>
            <h3>${t('help.ai.title')}</h3>
            <p class="hint" style="margin-bottom:0">${t('help.ai.desc')}</p>
          </div>
          <span class="badge primary">${icon('sparkles')} AI</span>
        </div>
        <div class="chat" id="aiChat"></div>
        <form class="row mt-2" id="aiForm" style="gap:7px;flex-wrap:nowrap">
          <input class="input" id="aiInput" maxlength="400" placeholder="${t('help.ai.placeholder')}" autocomplete="off" />
          <button class="btn btn-primary" type="submit" aria-label="${t('common.send')}" style="flex:0 0 auto">${icon('send')}</button>
        </form>
        <div class="quick-prompts" id="aiQuick">
          ${[t('help.ai.quick1'), t('help.ai.quick2'), t('help.ai.quick3'), t('help.ai.quick4')].map((q) => `<button type="button" data-prompt="${escapeHTML(q)}">${escapeHTML(q)}</button>`).join('')}
        </div>
      </div>
      <div class="card tool-card">
        <h3>${t('help.tab.ai')}</h3>
        <p class="hint">${t('help.ai.desc')}</p>
        <div class="stack">
          ${[t('help.ai.quick1'), t('help.ai.quick2'), t('help.ai.quick3'), t('help.ai.quick4')].map((q) => `<button class="row" data-prompt="${escapeHTML(q)}" style="width:100%;text-align:left;padding:10px 12px;background:var(--surface-2);border-radius:11px;font-size:12px;gap:9px">${icon('sparkles')}<span>${escapeHTML(q)}</span></button>`).join('')}
        </div>
        <div class="demo-hint mt-3">
          <span>🧭</span>
          <div>${t('help.ai.welcome')}</div>
        </div>
      </div>
    </div>`;

  const chatEl = host.querySelector('#aiChat');
  const form = host.querySelector('#aiForm');
  const input = host.querySelector('#aiInput');

  const messageHTML = (m) => {
    if (m.role === 'user') {
      return `<div class="msg me"><div class="msg-body">${escapeHTML(m.text)}</div></div>`;
    }
    const places = m.places?.length ? `<div class="mini-cards">${m.places.slice(0, 6).map((p) => `
      <button class="mini-card" data-open-place="${p.id}">
        <span class="emoji">${TYPE_EMOJI[p.type] || '📍'}</span>
        <div><strong>${escapeHTML(L(p))}</strong><small>${escapeHTML(p.city || '')} · ★ ${Number(p.rating || 0).toFixed(1)}</small></div>
      </button>`).join('')}</div>` : '';
    const services = m.services?.length ? `<div class="mini-cards">${m.services.slice(0, 6).map((s) => `
      <button class="mini-card" data-open-service="${s.id}">
        <span class="emoji">${CAT_EMOJI[s.category] || '📍'}</span>
        <div><strong>${escapeHTML(s.name)}</strong><small>${escapeHTML(s.city || '')} · ${escapeHTML(s.hours || '')}</small></div>
      </button>`).join('')}</div>` : '';
    const tips = m.tips?.length ? `<div class="row" style="gap:4px;margin-top:7px">${m.tips.map((tip) => `<span class="badge">${escapeHTML(tip)}</span>`).join('')}</div>` : '';
    const offline = m.role === 'bot' && m.source === 'local' ? `<div class="row" style="gap:4px;margin-top:7px"><span class="badge">${t('common.offline')}</span></div>` : '';
    return `<div class="msg"><span class="avatar" style="background:var(--primary)">🧭</span><div class="msg-body" style="white-space:pre-wrap">${escapeHTML(m.text)}${places}${services}${tips}${offline}</div></div>`;
  };

  const paintChat = () => {
    chatEl.innerHTML = aiHistory.map(messageHTML).join('');
    chatEl.scrollTop = chatEl.scrollHeight;
  };

  const send = async (text) => {
    const message = String(text || '').trim();
    if (!message) return;
    aiHistory.push({ role: 'user', text: message });
    paintChat();
    input.value = '';
    input.disabled = true;
    chatEl.insertAdjacentHTML('beforeend', `<div class="msg" id="aiTyping"><span class="avatar" style="background:var(--primary)">🧭</span><div class="msg-body"><span class="spinner" style="display:inline-block;vertical-align:middle"></span></div></div>`);
    chatEl.scrollTop = chatEl.scrollHeight;
    try {
      const res = await api.post('/api/assistant', { message, lang: state.lang, history: aiHistory.slice(-7, -1) });
      aiHistory.push({ role: 'bot', text: res.text, places: res.places || [], services: res.services || [], tips: res.tips || [], source: res.source });
      if (alive()) paintChat();
    } catch (err) {
      if (alive()) {
        document.getElementById('aiTyping')?.remove();
        aiHistory.push({ role: 'bot', text: err.message || t('common.error') });
        paintChat();
      }
    } finally {
      input.disabled = false;
      input.focus();
    }
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
  host.querySelectorAll('[data-prompt]').forEach((btn) => btn.addEventListener('click', () => send(btn.dataset.prompt)));
  paintChat();
}
