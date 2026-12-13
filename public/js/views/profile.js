// =========================================================
//  TRAVEL MAP — Profile & settings
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, openModal, dateFmt, fmtNum,
  L, setLang, setTheme, setSeason, setCurrency, locale
} from '../core.js';
import {
  emptyState, openAuthModal, logout, placeCardHTML
} from '../components.js';

export async function renderProfile(view) {
  if (!state.user) {
    view.innerHTML = `
      <div class="view-enter">
        <div class="page-head">
          <div>
            <span class="eyebrow">${t('profile.eyebrow')}</span>
            <h1>${t('profile.title')}</h1>
            <p>${t('profile.guestDesc')}</p>
          </div>
        </div>
        <div class="card auth-card">
          <div class="center">
            <div style="font-size:46px">🌍</div>
            <h2 style="font-size:22px;font-weight:800;margin-top:6px">${t('profile.guest')}</h2>
            <p class="small muted" style="margin-top:5px">${t('profile.guestDesc')}</p>
          </div>
          <div class="stack mt-3">
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px">${icon('suitcase')}<span class="small">${t('travel.subtitle')}</span></div>
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px">${icon('heart')}<span class="small">${t('profile.favorites')}</span></div>
            <div class="row" style="gap:10px;padding:11px;background:var(--surface-2);border-radius:11px">${icon('wallet')}<span class="small">${t('budget.subtitle')}</span></div>
          </div>
          <button class="btn btn-primary btn-block mt-3" data-login>${t('profile.loginBtn')}</button>
          <button class="btn btn-ghost btn-block mt-2" data-register>${t('profile.registerBtn')}</button>
          <div class="demo-hint mt-3">
            <span>💡</span>
            <div><strong>${t('profile.demo')}</strong><br /><code>demo@travel.uz</code> / <code>demo1234</code></div>
          </div>
        </div>
      </div>`;
    view.querySelector('[data-login]').onclick = () => openAuthModal('login');
    view.querySelector('[data-register]').onclick = () => openAuthModal('register');
    return;
  }

  view.innerHTML = `<div class="view-enter"><div class="skeleton" style="height:150px;border-radius:22px;margin-bottom:14px"></div><div class="skeleton" style="height:320px;border-radius:22px"></div></div>`;

  let stats = { trips: 0, favorites: 0, reviews: 0, posts: 0, expenses: 0 };
  let favorites = [];
  try {
    const [statsRes, favRes] = await Promise.all([
      api.get('/api/me/stats'),
      api.get('/api/favorites')
    ]);
    stats = statsRes;
    favorites = favRes.places;
  } catch (err) {
    view.innerHTML = `<div class="view-enter">${emptyState('👤', t('common.error'), err.message,
      `<button class="btn btn-primary btn-sm" onclick="location.reload()">${t('common.retry')}</button>`)}</div>`;
    return;
  }

  const user = state.user;
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || '🌍';
  const currencies = state.currencies.length
    ? state.currencies
    : [{ code: 'USD' }, { code: 'EUR' }, { code: 'UZS' }, { code: 'RUB' }, { code: 'TRY' }, { code: 'AED' }, { code: 'JPY' }];

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('profile.eyebrow')}</span>
          <h1>${t('profile.title')}</h1>
          <p>${t('profile.subtitle')}</p>
        </div>
        <div class="row" style="gap:7px">
          <button class="btn btn-ghost" id="profileTrips">${icon('suitcase')} ${t('nav.travel')}</button>
          <button class="btn btn-ghost" id="profileLogout" style="color:var(--danger)">${icon('logout')} ${t('profile.logout')}</button>
        </div>
      </div>

      <div class="card profile-head">
        <span class="avatar" style="background:${escapeHTML(user.avatar_color)}">${escapeHTML(initials)}</span>
        <div class="profile-id">
          <h2>${escapeHTML(user.name)}</h2>
          <p class="profile-email">${escapeHTML(user.email)}</p>
          <p class="profile-meta">${icon('calendar')} ${t('profile.memberSince', { date: dateFmt(user.created_at) })}</p>
        </div>
        <button class="btn btn-ghost btn-sm" id="editName">${icon('settings')} ${t('profile.editName')}</button>
      </div>

      <div class="stat-grid mt-3">
        <div class="stat"><span>${t('profile.stat.trips')}</span><strong>${fmtNum(stats.trips)}</strong><small>${t('nav.travel')}</small></div>
        <div class="stat"><span>${t('profile.stat.favorites')}</span><strong>${fmtNum(stats.favorites)}</strong><small>${t('profile.favorites')}</small></div>
        <div class="stat"><span>${t('profile.stat.reviews')}</span><strong>${fmtNum(stats.reviews)}</strong><small>${t('place.reviews')}</small></div>
        <div class="stat"><span>${t('profile.stat.posts')}</span><strong>${fmtNum(stats.posts)}</strong><small>${t('nav.community')}</small></div>
      </div>

      <div class="tool-grid mt-3">
        <div class="card tool-card">
          <h3>${t('profile.settings')}</h3>
          <p class="hint">${t('profile.season')} · ${t('profile.theme')} · ${t('profile.language')}</p>

          <div class="settings-row">
            <div><strong>${t('profile.language')}</strong><small>${t('top.search')}</small></div>
            <select class="select" id="setLang">
              <option value="uz" ${state.lang === 'uz' ? 'selected' : ''}>O‘zbekcha</option>
              <option value="ru" ${state.lang === 'ru' ? 'selected' : ''}>Русский</option>
              <option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>

          <div class="settings-row">
            <div><strong>${t('profile.currency')}</strong><small>${t('budget.converted', { cur: state.currency })}</small></div>
            <select class="select" id="setCurrency">
              ${currencies.map((c) => `<option value="${c.code}" ${c.code === state.currency ? 'selected' : ''}>${c.code}</option>`).join('')}
            </select>
          </div>

          <div class="settings-row">
            <div><strong>${t('profile.season')}</strong><small>${t('season.subtitle')}</small></div>
            <select class="select" id="setSeason">
              <option value="auto" ${state.season === 'auto' ? 'selected' : ''}>🌗 ${t('season.auto')}</option>
              <option value="spring" ${state.season === 'spring' ? 'selected' : ''}>🌸 ${t('season.spring')}</option>
              <option value="summer" ${state.season === 'summer' ? 'selected' : ''}>☀️ ${t('season.summer')}</option>
              <option value="autumn" ${state.season === 'autumn' ? 'selected' : ''}>🍂 ${t('season.autumn')}</option>
              <option value="winter" ${state.season === 'winter' ? 'selected' : ''}>❄️ ${t('season.winter')}</option>
            </select>
          </div>

          <div class="settings-row">
            <div><strong>${t('profile.theme')}</strong><small>${t('theme.light')} / ${t('theme.dark')}</small></div>
            <select class="select" id="setTheme">
              <option value="auto" ${state.theme === 'auto' ? 'selected' : ''}>${t('theme.auto')}</option>
              <option value="light" ${state.theme === 'light' ? 'selected' : ''}>${t('theme.light')}</option>
              <option value="dark" ${state.theme === 'dark' ? 'selected' : ''}>${t('theme.dark')}</option>
            </select>
          </div>

          <div class="demo-hint mt-3">
            <span>🔐</span>
            <div>${t('profile.saved')} — ${t('profile.account')}</div>
          </div>
        </div>

        <div class="card tool-card">
          <div class="row" style="justify-content:space-between">
            <h3>${t('profile.favorites')}</h3>
            <span class="badge primary">${favorites.length}</span>
          </div>
          ${favorites.length
            ? `<div class="grid g2 mt-2">${favorites.slice(0, 6).map((p) => placeCardHTML(p, { desc: false })).join('')}</div>`
            : `<div class="center" style="padding:24px 8px">
                <div style="font-size:34px">🤍</div>
                <p class="small muted" style="margin-top:5px">${t('profile.noFavoritesDesc')}</p>
                <a class="btn btn-soft btn-sm mt-2" href="#/map">${icon('map')} ${t('common.viewOnMap')}</a>
              </div>`}
        </div>
      </div>
    </div>`;

  view.querySelector('#profileTrips').onclick = () => { location.hash = '#/travel'; };
  view.querySelector('#profileLogout').onclick = async () => {
    await logout();
  };

  view.querySelector('#editName').onclick = () => {
    const modal = openModal({
      title: t('profile.editName'),
      size: 'slim',
      body: `<form id="nameForm" class="stack"><label class="field"><span class="label">${t('profile.name')}</span><input class="input" name="name" value="${escapeHTML(user.name)}" required minlength="2" /></label><button class="btn btn-primary btn-block" type="submit">${t('common.save')}</button></form>`
    });
    modal.body.querySelector('#nameForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = modal.body.querySelector('input[name=name]').value.trim();
      if (name.length < 2) return toast(t('error.fill'), 'error');
      try {
        const res = await api.patch('/api/me', { name });
        state.user = res.user;
        toast(t('common.saved'), 'ok');
        modal.close();
        document.dispatchEvent(new CustomEvent('tm:auth', { detail: state.user }));
      } catch (err) { toast(err.message, 'error'); }
    });
  };

  const refresh = () => document.dispatchEvent(new CustomEvent('tm:refresh'));

  view.querySelector('#setLang').addEventListener('change', (e) => {
    setLang(e.target.value);
    refresh();
  });
  view.querySelector('#setCurrency').addEventListener('change', (e) => {
    setCurrency(e.target.value);
    refresh();
  });
  view.querySelector('#setSeason').addEventListener('change', (e) => {
    setSeason(e.target.value);
    refresh();
  });
  view.querySelector('#setTheme').addEventListener('change', (e) => {
    setTheme(e.target.value);
    refresh();
  });
}
