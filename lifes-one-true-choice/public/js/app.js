// =========================================================
//  Life’s One True Choice — app shell, router, search, preferences
// =========================================================

import {
  api, state, t, icon, NAV, BOTTOM_NAV, escapeHTML, openModal, applyPrefs,
  setLang, setTheme, setSeason, setCurrency, effectiveSeason, effectiveTheme,
  monthSeason, loadRates, toast, debounce, SEASON_EMOJI, L, closeTopModal
} from './core.js';
import { initComponentEvents, loadFavorites, openAuthModal, openPlace, openService, logout, applyServerPrefs } from './components.js';

import { renderMap } from './views/map.js';
import { renderExplore } from './views/explore.js';
import { renderTour3d } from './views/tour3d.js';
import { createSeasonFX } from './season-fx.js';
import { SEASON_PHOTOS } from './season-photos.js';
import { renderCrafts } from './views/crafts.js';
import { renderNearby } from './views/nearby.js';
import { renderHelp } from './views/help.js';
import { renderTravel } from './views/travel.js';
import { renderWeather } from './views/weather.js';
import { renderSafety } from './views/safety.js';
import { renderCommunity } from './views/community.js';
import { renderBudget } from './views/budget.js';
import { renderProfile } from './views/profile.js';

const VIEWS = {
  explore: renderExplore,
  map: renderMap,
  tour3d: renderTour3d,
  crafts: renderCrafts,
  nearby: renderNearby,
  help: renderHelp,
  travel: renderTravel,
  weather: renderWeather,
  safety: renderSafety,
  community: renderCommunity,
  budget: renderBudget,
  profile: renderProfile
};

const NAV_ICON = Object.fromEntries(NAV.map((n) => [n.route, n.icon]));
const SEASON_KEYS = { spring: 'season.spring', summer: 'season.summer', autumn: 'season.autumn', winter: 'season.winter', auto: 'season.auto' };
let fx = null;
const SEASON_PREVIEW = {
  auto: 'conic-gradient(from 45deg, #7fc8e8, #f6c7da, #f3ce6b, #e9f3fb, #7fc8e8)',
  spring: 'linear-gradient(135deg, #9ed4f2, #f4c8dd)',
  summer: 'linear-gradient(135deg, #ffe173, #fff8df)',
  autumn: 'linear-gradient(135deg, #e0a04e, #35658a)',
  winter: 'linear-gradient(135deg, #f6f9fc, #e46c7e)'
};

/* ---------------- shell ---------------- */
function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || '🌍';
}

function renderShell() {
  const active = currentRoute().route;

  document.getElementById('nav').innerHTML = `
    <div class="nav-label">${t('nav.label')}</div>
    ${NAV.map((item) => `
      <a class="nav-item ${item.route === active ? 'active' : ''}" href="#/${item.route}" data-route="${item.route}">
        ${icon(item.icon)}<span>${t(item.key)}</span>
      </a>`).join('')}`;

  document.getElementById('bottomNav').innerHTML = BOTTOM_NAV.map((route) => {
    const item = NAV.find((n) => n.route === route);
    return `<a href="#/${route}" class="${route === active ? 'active' : ''}">${icon(item.icon)}<span>${t(item.key)}</span></a>`;
  }).join('');

  const themeBtn = document.getElementById('themeBtn');
  themeBtn.innerHTML = icon(effectiveTheme() === 'dark' ? 'moon' : effectiveTheme() === 'light' ? 'sun' : 'palette');
  themeBtn.title = `${t('theme.light')} / ${t('theme.dark')} / ${t('theme.auto')}`;

  const season = effectiveSeason();
  document.getElementById('seasonBtnIcon').textContent = SEASON_EMOJI[season];
  document.getElementById('seasonBtnLabel').textContent = t(SEASON_KEYS[season]);
  document.getElementById('seasonOrb').textContent = SEASON_EMOJI[season];
  document.getElementById('seasonName').textContent = t(SEASON_KEYS[state.season]);

  fx?.setSeason(season, effectiveTheme() === 'dark');
  const photo = SEASON_PHOTOS[season]?.[0];
  document.documentElement.style.setProperty('--season-photo', photo ? `url("${photo.src}")` : 'none');
  document.getElementById('seasonOpen').innerHTML = icon('chevronDown');
  document.getElementById('menuBtn').innerHTML = icon('menu');
  document.getElementById('gsIcon').innerHTML = icon('search');
  document.getElementById('globalSearch').placeholder = t('top.search');
  document.getElementById('langSelect').value = state.lang;

  const authBtn = document.getElementById('authBtn');
  authBtn.textContent = state.user ? t('top.account') : t('top.login');

  const userChip = document.getElementById('userChip');
  userChip.innerHTML = state.user
    ? `<span class="avatar" style="background:${escapeHTML(state.user.avatar_color)}">${escapeHTML(initials(state.user.name))}</span>
       <div><strong>${escapeHTML(state.user.name)}</strong><small>${escapeHTML(state.user.email)}</small></div>
       ${icon('chevronRight')}`
    : `<span class="avatar" style="background:var(--surface-3);color:var(--muted)">${icon('user')}</span>
       <div><strong>${t('profile.guest')}</strong><small>${t('profile.login')}</small></div>
       ${icon('chevronRight')}`;
  userChip.onclick = () => { closeSidebar(); state.user ? go('profile') : openAuthModal('login'); };

  document.getElementById('seasonMini').onclick = () => openSeasonModal();
}

function updateNavActive() {
  const active = currentRoute().route;
  document.querySelectorAll('[data-route]').forEach((el) => el.classList.toggle('active', el.dataset.route === active));
  document.querySelectorAll('#bottomNav a').forEach((el) => {
    el.classList.toggle('active', el.getAttribute('href') === `#/${active}`);
  });
}

/* ---------------- router ---------------- */
export function currentRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, queryString] = raw.split('?');
  const route = VIEWS[path] ? path : 'explore';
  const params = Object.fromEntries(new URLSearchParams(queryString || ''));
  return { route, params, path: path || 'explore' };
}

export function go(route, params = {}) {
  const qs = new URLSearchParams(params).toString();
  location.hash = `#/${route}${qs ? '?' + qs : ''}`;
}

let rendering = false;
async function router() {
  const { route, params } = currentRoute();
  renderShell();
  updateNavActive();
  closeSidebar();

  // navigating away closes any open dialogs
  for (let i = 0; i < 5 && document.querySelector('#modalRoot .modal'); i++) closeTopModal();
  window.__tmCleanup?.();
  window.__tmCleanup = null;
  document.body.dataset.route = route;
  fx?.setIntensity(route === 'map' || route === 'tour3d' ? 0.55 : 1);

  const view = document.getElementById('view');
  view.innerHTML = `<div class="view-enter"><div class="skeleton" style="height:120px;border-radius:22px;margin-bottom:16px"></div><div class="grid g3"><div class="skeleton" style="height:220px"></div><div class="skeleton" style="height:220px"></div><div class="skeleton" style="height:220px"></div></div></div>`;

  rendering = true;
  try {
    await VIEWS[route](view, params);
    view.firstElementChild?.classList.add('view-enter');
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="card" style="padding:40px;text-align:center">
      <div style="font-size:34px;margin-bottom:8px">🧭</div>
      <h2 style="font-size:17px;margin-bottom:6px">${t('common.error')}</h2>
      <p class="small muted" style="margin-bottom:14px">${escapeHTML(err.message || '')}</p>
      <button class="btn btn-primary btn-sm" onclick="location.reload()">${t('common.retry')}</button>
    </div>`;
  } finally {
    rendering = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    view.focus({ preventScroll: true });
  }

  if (params.place && route !== 'tour3d') setTimeout(() => openPlace(Number(params.place)), 300);
}

/* ---------------- sidebar ---------------- */
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('scrim').classList.add('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('scrim').classList.remove('open');
}

/* ---------------- season modal ---------------- */
function openSeasonModal() {
  const options = ['auto', 'spring', 'summer', 'autumn', 'winter'];
  openModal({
    title: t('season.title'),
    size: 'slim',
    body: `
      <p class="small muted" style="margin-bottom:12px">${t('season.subtitle')}</p>
      <div class="stack" style="gap:8px">
        ${options.map((key) => {
          const active = state.season === key;
          const emoji = key === 'auto' ? '🌗' : SEASON_EMOJI[key];
          const label = t(SEASON_KEYS[key]);
          const desc = t(`season.${key}.desc`);
          const ph = key === 'auto' ? null : SEASON_PHOTOS[key]?.[0];
          return `<button class="row season-option ${active ? 'active' : ''}" data-season="${key}" data-season-key="${key}">
            <span class="season-swatch" style="background:${ph ? `center/cover url('${ph.src}')` : SEASON_PREVIEW[key]}">${emoji}</span>
            <span style="flex:1;display:grid;line-height:1.3"><strong style="font-size:13px">${label}</strong><small class="muted" style="font-size:10.5px">${desc}</small></span>
            ${active ? `<span style="color:var(--primary)">${icon('check')}</span>` : ''}
          </button>`;
        }).join('')}
      </div>`,
    onMount(el, modal) {
      el.querySelectorAll('[data-season]').forEach((btn) => btn.onclick = (e) => {
        modal.close();
        changeSeason(btn.dataset.season, e);
      });
    }
  });
}

/* ---------------- season change with a circular reveal ---------------- */
export function changeSeason(next, evt) {
  const x = evt?.clientX ?? innerWidth / 2;
  const y = evt?.clientY ?? innerHeight / 2;
  const apply = () => {
    setSeason(next);
    renderShell();
    document.dispatchEvent(new CustomEvent('tm:season-applied', { detail: effectiveSeason() }));
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduce) {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.documentElement.style.setProperty('--vt-x', `${x}px`);
    document.documentElement.style.setProperty('--vt-y', `${y}px`);
    document.documentElement.style.setProperty('--vt-r', `${r}px`);
    document.documentElement.classList.add('season-vt');
    const vt = document.startViewTransition(apply);
    vt.finished.finally(() => document.documentElement.classList.remove('season-vt'));
  } else {
    apply();
  }
  fx?.burst();
  const label = next === 'auto' ? t('season.auto') : t(SEASON_KEYS[next]);
  toast(`${next === 'auto' ? '🌗' : SEASON_EMOJI[next]} ${t('season.changed', { s: label })}`, 'ok');
}

/* ---------------- language ---------------- */
function changeLang(lang) {
  if (lang === state.lang) return;
  setLang(lang);
  document.querySelectorAll('.modal-root.open').forEach((m) => m.remove());
  document.body.style.overflow = '';
  renderShell();
  router();
}

/* ---------------- global search ---------------- */
function setupSearch() {
  const input = document.getElementById('globalSearch');
  const results = document.getElementById('gsResults');
  let items = [];
  let selected = -1;

  const hide = () => { results.hidden = true; selected = -1; };

  const render = (data, query) => {
    items = [];
    const groups = [];
    if (data.countries?.length) {
      groups.push(['🌍 ' + t('nav.map'), data.countries.map((c) => {
        items.push({ type: 'country', data: c });
        return `<div class="gs-item" data-idx="${items.length - 1}">
          <span class="gs-emoji">${c.flag || '🌍'}</span>
          <div><div>${escapeHTML(L(c))}</div><div class="gs-sub">${escapeHTML((L(c, 'capital')) || '')}</div></div>
        </div>`;
      })]);
    }
    if (data.places?.length) {
      groups.push(['🏛️ ' + t('type.all'), data.places.map((p) => {
        items.push({ type: 'place', data: p });
        return `<div class="gs-item" data-idx="${items.length - 1}">
          <span class="gs-emoji">📍</span>
          <div><div>${escapeHTML(L(p))}</div><div class="gs-sub">${escapeHTML(p.city || '')} · ${escapeHTML(p.country_code || '')}</div></div>
        </div>`;
      })]);
    }
    if (data.services?.length) {
      groups.push(['🧭 ' + t('nav.nearby'), data.services.map((s) => {
        items.push({ type: 'service', data: s });
        return `<div class="gs-item" data-idx="${items.length - 1}">
          <span class="gs-emoji">📍</span>
          <div><div>${escapeHTML(s.name)}</div><div class="gs-sub">${escapeHTML(s.city || '')}</div></div>
        </div>`;
      })]);
    }
    results.innerHTML = groups.length
      ? groups.map(([title, html]) => `<div class="gs-group"><div class="gs-group-title">${title}</div>${html.join('')}</div>`).join('')
      : `<div class="gs-empty">${t('common.noResults')} — “${escapeHTML(query)}”</div>`;
    results.hidden = false;
  };

  const run = debounce(async (q) => {
    if (q.trim().length < 2) { hide(); return; }
    try {
      const data = await api.get(`/api/search?q=${encodeURIComponent(q.trim())}`);
      render(data, q);
    } catch { hide(); }
  }, 220);

  input.addEventListener('input', () => run(input.value));
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2 && results.innerHTML) results.hidden = false; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { hide(); input.blur(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      selected = (selected + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      results.querySelectorAll('.gs-item').forEach((el) => el.classList.toggle('sel', Number(el.dataset.idx) === selected));
      results.querySelector('.gs-item.sel')?.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && selected >= 0) {
      e.preventDefault();
      const item = items[selected];
      pick(item);
    }
  });

  const pick = (item) => {
    if (!item) return;
    hide();
    input.value = '';
    input.blur();
    if (item.type === 'place') openPlace(item.data.id);
    else if (item.type === 'service') openService(item.data.id);
    else if (item.type === 'country') go('map', { country: item.data.code });
  };

  results.addEventListener('click', (e) => {
    const el = e.target.closest('[data-idx]');
    if (el) pick(items[Number(el.dataset.idx)]);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.global-search')) hide();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
}

/* ---------------- boot ---------------- */
async function boot() {
  applyPrefs();
  const canvas = document.getElementById('seasonCanvas');
  if (canvas) fx = createSeasonFX(canvas);
  renderShell();
  initComponentEvents();

  try {
    const { user } = await api.get('/api/auth/me');
    if (user) {
      state.user = user;
      applyServerPrefs(user);
    }
  } catch { /* offline */ }

  renderShell();
  if (state.user) await loadFavorites();

  api.get('/api/cities').then((res) => { state.cities = res.cities; }).catch(() => {});
  loadRates().catch(() => {});

  window.addEventListener('hashchange', router);
  window.addEventListener('resize', debounce(() => renderShell(), 200));

  document.getElementById('menuBtn').onclick = openSidebar;
  document.getElementById('scrim').onclick = closeSidebar;
  document.getElementById('seasonBtn').onclick = openSeasonModal;
  document.getElementById('authBtn').onclick = () => { state.user ? go('profile') : openAuthModal('login'); };
  document.getElementById('langSelect').onchange = (e) => changeLang(e.target.value);
  document.getElementById('themeBtn').onclick = () => {
    const order = { light: 'dark', dark: 'auto', auto: 'light' };
    setTheme(order[state.theme] || 'light');
    renderShell();
    toast(t(state.theme === 'auto' ? 'theme.auto' : state.theme === 'dark' ? 'theme.dark' : 'theme.light'));
  };

  document.addEventListener('tm:auth', () => {
    renderShell();
    router();
  });
  document.addEventListener('tm:refresh', () => { router(); });
  document.addEventListener('tm:favorites', () => {
    renderShell();
    if (currentRoute().route === 'profile') router();
  });
  document.addEventListener('tm:lang', () => { renderShell(); });
  document.addEventListener('tm:currency', () => { renderShell(); });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.theme === 'auto') { applyPrefs(); renderShell(); if (!rendering) router(); }
  });

  window.addEventListener('online', () => toast(t('toast.online'), 'ok'));
  window.addEventListener('offline', () => toast(t('toast.offline'), 'error'));

  setupSearch();

  if (!location.hash) history.replaceState(null, '', '#/explore');
  await router();

  document.getElementById('app').hidden = false;
  setTimeout(() => document.getElementById('splash').classList.add('done'), 150);
}

boot();
