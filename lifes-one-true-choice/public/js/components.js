// =========================================================
//  Life’s One True Choice — shared components: cards, details, auth, trips
// =========================================================

import {
  api, state, t, L, Ldesc, icon, toast, openModal, confirmDialog, escapeHTML,
  coverHTML, starsHTML, typeLabel, catLabel, CAT_EMOJI, money, fmtNum, dateFmt,
  copyText, shareOrCopy, effectiveSeason, setLang, setTheme, setSeason, setCurrency,
  applyPrefs, loadRates, hueOf
} from './core.js';
import { mediaTabsHTML, bindMediaTabs, guidePlayer } from './media.js';

/* ---------------- favorites ---------------- */
export async function loadFavorites() {
  if (!state.user) {
    state.favorites.clear();
    state.favoritesReady = false;
    return;
  }
  try {
    const { places } = await api.get('/api/favorites');
    state.favorites = new Set(places.map((p) => p.id));
    state.favoritesReady = true;
  } catch { /* ignore */ }
}

export const isFavorite = (id) => state.favorites.has(Number(id));

export async function toggleFavorite(placeId) {
  if (!state.user) return openAuthModal('login');
  const id = Number(placeId);
  const fav = isFavorite(id);
  try {
    if (fav) {
      await api.del(`/api/favorites/${id}`);
      state.favorites.delete(id);
      toast(t('toast.favoriteRemoved'));
    } else {
      await api.post('/api/favorites', { place_id: id });
      state.favorites.add(id);
      toast(t('toast.favoriteAdded'), 'ok');
    }
    document.querySelectorAll(`[data-fav="${id}"]`).forEach((btn) => btn.classList.toggle('on', !fav));
    document.querySelectorAll(`[data-fav-btn="${id}"]`).forEach((btn) => {
      btn.classList.toggle('btn-soft', !fav);
      btn.classList.toggle('btn-ghost', fav);
      btn.innerHTML = `${icon('heart')}${fav ? t('place.save') : t('place.saved')}`;
    });
    document.dispatchEvent(new CustomEvent('tm:favorites'));
  } catch (err) {
    toast(err.message || t('common.error'), 'error');
  }
}

/* ---------------- cards ---------------- */
export function placeCardHTML(place, { desc = true } = {}) {
  const price = place.free_entry ? t('common.free') : (place.entrance_fee || '');
  return `
    <article class="place-card" data-open-place="${place.id}" tabindex="0" role="button" aria-label="${escapeHTML(L(place))}">
      ${coverHTML(place, { fav: true, favorite: isFavorite(place.id), price, badge: place.open_24_7 ? '24/7' : '' })}
      <div class="pc-body">
        <div class="pc-top">
          <span class="pc-type">${escapeHTML(typeLabel(place.type))}</span>
          <span class="pc-country">${escapeHTML(place.country_code || '')}</span>
        </div>
        <h3>${escapeHTML(L(place))}</h3>
        <div class="pc-loc">${icon('mapPin')} ${escapeHTML(place.city || '')}${place.country_uz ? `, ${escapeHTML(L({ name: place.country_uz, name_en: place.country_en, name_ru: place.country_ru }))}` : ''}</div>
        ${desc ? `<p class="pc-desc">${escapeHTML(Ldesc(place))}</p>` : ''}
      </div>
    </article>`;
}

export function serviceCardHTML(service, { distance = null, compact = false } = {}) {
  const phone = service.phone && service.phone !== '—' ? service.phone : null;
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${service.lat},${service.lon}`;
  return `
    <article class="service-card" data-open-service="${service.id}">
      <div class="sc-head">
        <span class="sc-icon">${CAT_EMOJI[service.category] || '📍'}</span>
        <div>
          <strong>${escapeHTML(service.name)}</strong>
          <small>${escapeHTML(catLabel(service.category))} · ${escapeHTML(service.city)}</small>
        </div>
        <span class="badge primary" style="margin-left:auto">${Number(service.rating).toFixed(1)} ★</span>
      </div>
      ${compact ? '' : `<div class="sc-meta">
        <span class="badge">${icon('clock')} ${escapeHTML(service.hours || '—')}</span>
        ${distance !== null ? `<span class="badge">${escapeHTML(distance)} ${t('common.km')}</span>` : ''}
        ${service.open_24_7 ? `<span class="badge ok">${t('common.open24')}</span>` : ''}
        <span class="badge">${escapeHTML(t('price.' + Math.min(4, Math.max(1, service.price_level || 2))))}</span>
      </div>`}
      <div class="sc-actions">
        ${phone ? `<a class="btn btn-ghost btn-sm" href="tel:${escapeHTML(phone.replace(/\s/g, ''))}" onclick="event.stopPropagation()">${icon('phone')} ${t('nearby.call')}</a>` : ''}
        <a class="btn btn-soft btn-sm" href="${dir}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${icon('navigation')} ${t('common.route')}</a>
      </div>
    </article>`;
}

export function emptyState(emoji, title, desc = '', actionHTML = '') {
  return `<div class="empty">
    <div class="emoji">${emoji}</div>
    <h3>${escapeHTML(title)}</h3>
    ${desc ? `<p>${escapeHTML(desc)}</p>` : ''}
    ${actionHTML}
  </div>`;
}

/* ---------------- service details ---------------- */
export async function openService(service) {
  let s = service;
  if (typeof service === 'number') {
    const res = await api.get('/api/services?limit=200');
    s = res.services.find((x) => x.id === service);
  }
  if (!s) return;
  const phone = s.phone && s.phone !== '—' ? s.phone : null;
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
  openModal({
    title: s.name,
    size: 'slim',
    body: `
      <div class="row" style="align-items:flex-start;gap:14px">
        <span class="sc-icon" style="width:56px;height:56px;font-size:28px;border-radius:14px">${CAT_EMOJI[s.category] || '📍'}</span>
        <div style="flex:1;min-width:0">
          <div class="row" style="gap:6px;margin-bottom:4px">
            <span class="badge primary">${escapeHTML(catLabel(s.category))}</span>
            <span class="badge">${Number(s.rating).toFixed(1)} ★</span>
            ${s.open_24_7 ? `<span class="badge ok">24/7</span>` : ''}
          </div>
          <p class="small muted">${escapeHTML(s.address || s.city)}</p>
        </div>
      </div>
      <div class="pd-info" style="margin-top:14px">
        <div>${icon('clock')}<div><span>${t('place.hours')}</span><strong>${escapeHTML(s.hours || '—')}</strong></div></div>
        <div>${icon('bank')}<div><span>${t('common.category')}</span><strong>${escapeHTML(t('price.' + Math.min(4, Math.max(1, s.price_level || 2))))}</strong></div></div>
      </div>
      <div class="pd-actions">
        ${phone ? `<a class="btn btn-primary btn-sm" href="tel:${escapeHTML(phone.replace(/\s/g, ''))}">${icon('phone')} ${escapeHTML(phone)}</a>` : ''}
        <a class="btn btn-ghost btn-sm" href="${dir}" target="_blank" rel="noopener">${icon('navigation')} ${t('common.route')}</a>
        <button class="btn btn-ghost btn-sm" data-add-trip-service="${s.id}">${icon('plus')} ${t('common.addToTrip')}</button>
      </div>`
  });
}

/* ---------------- place details ---------------- */
export async function openPlace(id, opts = {}) {
  let modalRef = null;
  const modal = openModal({
    title: '',
    size: 'wide place-modal',
    body: `<div style="padding:40px;display:grid;place-items:center"><span class="spinner"></span></div>`,
    onClose: () => modalRef?._cleanup?.()
  });
  modalRef = modal;
  modal.opts = opts;

  let data;
  try {
    data = await api.get(`/api/places/${id}`);
  } catch (err) {
    modal.body.innerHTML = emptyState('🗺️', t('error.notFound'), err.message);
    return;
  }
  renderPlace(modal, data);
}

function renderPlace(modal, data) {
  const { place, reviews, services, favorite } = data;
  modal._cleanup?.();
  const country = { name: place.country_uz, name_en: place.country_en, name_ru: place.country_ru };
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lon}`;
  const price = place.free_entry ? t('common.free') : (place.entrance_fee || '—');
  const ratingDist = [5, 4, 3, 2, 1];
  const avg = Number(place.rating || 0);

  modal.body.innerHTML = `
    <div class="pd-cover cover" style="--hue:${hueOf(place)}">
      ${place.image_url ? `<img class="cover-img" src="${escapeHTML(place.image_url)}" alt="${escapeHTML(L(place))}" onerror="this.remove()" />` : ''}
      <button class="icon-btn" data-close aria-label="close" style="position:absolute;top:12px;right:12px;z-index:4;background:rgba(10,25,34,.45);border-color:rgba(255,255,255,.25);color:#fff;backdrop-filter:blur(6px)">${icon('x')}</button>
      <span class="cover-emoji">${(await_emoji(place))}</span>
      <div class="cover-foot">
        <span class="badge" style="background:rgba(255,255,255,.92);color:#12232e">${escapeHTML(typeLabel(place.type))}</span>
        ${place.open_24_7 ? `<span class="badge ok">${t('common.open24')}</span>` : ''}
      </div>
    </div>

    <div class="pd-title">
      <div>
        <h2>${escapeHTML(L(place))}</h2>
        <p>${icon('mapPin')} ${escapeHTML(place.city || '')}, ${escapeHTML(L(country))}</p>
        <div class="row" style="margin-top:7px;gap:5px">
          ${starsHTML(avg)} <strong class="small">${avg.toFixed(1)}</strong>
          <span class="small muted">· ${fmtNum(place.reviews_count)} ${t('common.reviews')}</span>
        </div>
      </div>
      <div class="row" style="gap:6px">
        <button class="btn ${favorite ? 'btn-soft' : 'btn-ghost'} btn-sm" data-fav-btn="${place.id}">${icon('heart')}${favorite ? t('place.saved') : t('place.save')}</button>
        <button class="btn btn-ghost btn-sm" data-share-place>${icon('share')}</button>
      </div>
    </div>

    <div class="pd-quick">
      <button class="btn btn-primary btn-sm" data-quick="audio">${icon('headphones')} ${t('media.listen')}</button>
      <button class="btn btn-soft btn-sm" data-quick="video">${icon('film')} ${t('media.watch')}</button>
      <button class="btn btn-soft btn-sm" data-quick="tour3d">${icon('cube')} ${t('media.tab.3d')}</button>
    </div>

    ${mediaTabsHTML(modal.opts?.tab || 'info')}
    <div data-mpanel="audio" class="mpanel" hidden></div>
    <div data-mpanel="video" class="mpanel" hidden></div>
    <div data-mpanel="photos" class="mpanel" hidden></div>
    <div data-mpanel="info" class="mpanel">
    <p class="pd-desc">${escapeHTML(Ldesc(place))}</p>

    <div class="pd-info">
      <div>${icon('clock')}<div><span>${t('place.hours')}</span><strong>${escapeHTML(place.hours || '—')}</strong></div></div>
      <div>${icon('wallet')}<div><span>${t('place.fee')}</span><strong>${escapeHTML(price)}</strong></div></div>
      <div>${icon('calendar')}<div><span>${t('place.bestTime')}</span><strong>${escapeHTML(place.best_time || '—')}</strong></div></div>
      <div>${icon('mapPin')}<div><span>${t('place.address')}</span><strong>${escapeHTML(place.address || '—')}</strong></div></div>
    </div>

    <div class="pd-actions">
      <a class="btn btn-primary btn-sm" href="${dir}" target="_blank" rel="noopener">${icon('route')} ${t('place.route')}</a>
      <button class="btn btn-ghost btn-sm" data-add-trip-place="${place.id}">${icon('plus')} ${t('place.addTrip')}</button>
      <button class="btn btn-ghost btn-sm" data-copy="${escapeHTML(`${L(place)}, ${place.city} — ${dir}`)}">${icon('copy')} ${t('common.copy')}</button>
    </div>

    <div class="section-title"><h2>${t('place.nearby')}</h2><span class="small muted">${services.length} ${t('common.items')}</span></div>
    ${services.length ? `<div class="grid g2">${services.map((s) => serviceCardHTML(s, { distance: s.distance_km.toFixed(1), compact: true })).join('')}</div>` : `<p class="small muted">—</p>`}

    <div class="section-title"><h2>${t('place.reviews')}</h2><span class="small muted">${fmtNum(place.reviews_count)}</span></div>
    <div class="review-summary row" style="gap:18px;margin-bottom:10px">
      <div style="text-align:center"><div style="font-size:38px;font-weight:800;line-height:1">${avg.toFixed(1)}</div>${starsHTML(avg, 15)}<div class="tiny muted">${fmtNum(place.reviews_count)} ${t('common.reviews')}</div></div>
      <div style="flex:1;min-width:180px;display:grid;gap:4px">
        ${ratingDist.map((r) => `<div class="row" style="gap:6px;font-size:11px"><span style="width:8px">${r}</span><div style="flex:1;height:5px;background:var(--surface-3);border-radius:99px;overflow:hidden"><div style="height:100%;width:${Math.min(100, (r === Math.round(avg) ? 62 : r === Math.round(avg) - 1 ? 24 : 8))}%;background:var(--accent)"></div></div></div>`).join('')}
      </div>
    </div>

    ${reviews.length ? reviews.map((r) => `
      <div class="review">
        <span class="avatar" style="background:${escapeHTML(r.avatar_color)}">${escapeHTML(r.author.slice(0, 1).toUpperCase())}</span>
        <div>
          <div class="review-head"><strong>${escapeHTML(r.author)}</strong>${starsHTML(r.rating, 11)}<small>${dateFmt(r.created_at)}</small></div>
          <p>${escapeHTML(r.text || '')}</p>
        </div>
      </div>`).join('') : `<p class="small muted">${t('place.noReviews')}</p>`}

    <div class="card" style="padding:14px;margin-top:16px;background:var(--surface-2);box-shadow:none">
      ${state.user
        ? `<strong class="small">${t('place.addReview')}</strong>
           <div class="row" id="rateRow" style="gap:3px;margin:8px 0">
             ${[1, 2, 3, 4, 5].map((n) => `<button data-rate="${n}" style="color:var(--border-strong);padding:2px">${icon('star')}</button>`).join('')}
           </div>
           <textarea class="textarea" id="reviewText" placeholder="${t('place.reviewText')}" style="min-height:74px"></textarea>
           <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-primary btn-sm" id="reviewSubmit">${t('place.submitReview')}</button></div>`
        : `<div class="row" style="justify-content:space-between"><span class="small muted">${t('place.loginReview')}</span><button class="btn btn-ghost btn-sm" data-login>${t('profile.login')}</button></div>`}
    </div>
    </div>`;

  const goTour = () => { modal.close(); location.hash = `#/tour3d?place=${place.id}`; };
  modal._cleanup = bindMediaTabs(modal.body, place, { initial: modal.opts?.tab || 'info', onTour3d: goTour });
  modal.body.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.quick === 'tour3d') return goTour();
    if (b.dataset.quick === 'audio') guidePlayer.load(place);
    modal.body.querySelector(`[data-mtab="${b.dataset.quick}"]`)?.click();
    modal.body.querySelector('.media-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  // cover emoji fallback
  const coverEmoji = modal.body.querySelector('.pd-cover .cover-emoji');
  if (coverEmoji) coverEmoji.textContent = await_emoji(place);

  // share
  modal.body.querySelector('[data-share-place]')?.addEventListener('click', () => {
    shareOrCopy({
      title: L(place),
      text: `${L(place)} — ${place.city}. ${Ldesc(place)}`,
      url: `${location.origin}${location.pathname}#/map?place=${place.id}`
    });
  });

  // review stars
  let rating = 5;
  const rateRow = modal.body.querySelector('#rateRow');
  if (rateRow) {
    const paint = () => rateRow.querySelectorAll('[data-rate]').forEach((b) => {
      b.style.color = Number(b.dataset.rate) <= rating ? 'var(--accent)' : 'var(--border-strong)';
      b.querySelector('svg').style.fill = Number(b.dataset.rate) <= rating ? 'currentColor' : 'none';
    });
    paint();
    rateRow.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rate]');
      if (!b) return;
      rating = Number(b.dataset.rate);
      paint();
    });
    modal.body.querySelector('#reviewSubmit')?.addEventListener('click', async (e) => {
      const text = modal.body.querySelector('#reviewText').value.trim();
      if (!text) return toast(t('error.fill'), 'error');
      e.target.disabled = true;
      try {
        await api.post(`/api/places/${place.id}/reviews`, { rating, text });
        toast(t('place.reviewAdded'), 'ok');
        const fresh = await api.get(`/api/places/${place.id}`);
        renderPlace(modal, fresh);
      } catch (err) {
        toast(err.message, 'error');
        e.target.disabled = false;
      }
    });
  }

  modal.body.querySelector('[data-login]')?.addEventListener('click', () => openAuthModal('login'));
}

function await_emoji(place) {
  const map = { ancient: '🏛️', landmark: '🗼', museum: '🖼️', nature: '🏔️', beach: '🏖️', religious: '🕌', city: '🌆', shop: '🛍️' };
  return map[place.type] || '📍';
}

/* ---------------- auth ---------------- */
let authSuccessHandler = null;
export function onAuthSuccess(fn) { authSuccessHandler = fn; }

export function openAuthModal(mode = 'login') {
  let current = mode;
  const modal = openModal({
    title: '',
    size: 'slim',
    body: '<div id="authHost"></div>'
  });
  const host = modal.body.querySelector('#authHost');

  function paint() {
    const isLogin = current === 'login';
    host.innerHTML = `
      <div class="center" style="padding:8px 0 16px">
        <div style="font-size:32px;margin-bottom:6px">🌍</div>
        <h2 style="font-size:20px;font-weight:800;letter-spacing:-.02em">${isLogin ? t('profile.loginTitle') : t('profile.registerTitle')}</h2>
        <p class="small muted" style="margin-top:4px">${isLogin ? t('profile.loginDesc') : t('profile.registerDesc')}</p>
      </div>
      <div class="auth-tabs">
        <button data-tab="login" class="${isLogin ? 'active' : ''}">${t('profile.login')}</button>
        <button data-tab="register" class="${!isLogin ? 'active' : ''}">${t('profile.register')}</button>
      </div>
      <form id="authForm" class="stack" style="gap:10px">
        ${isLogin ? '' : `<label class="field"><span class="label">${t('profile.name')}</span><input class="input" name="name" placeholder="${t('profile.namePlaceholder')}" autocomplete="name" /></label>`}
        <label class="field"><span class="label">${t('profile.email')}</span><input class="input" type="email" name="email" placeholder="${t('profile.emailPlaceholder')}" autocomplete="email" required /></label>
        <label class="field"><span class="label">${t('profile.password')}</span><input class="input" type="password" name="password" placeholder="${t('profile.passwordPlaceholder')}" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required /></label>
        <button class="btn btn-primary btn-block btn-lg" type="submit" style="margin-top:4px">${isLogin ? t('profile.loginBtn') : t('profile.registerBtn')}</button>
      </form>
      ${isLogin ? `<div class="demo-hint">
        <span>💡</span>
        <div style="flex:1">
          <strong>${t('profile.demo')}</strong><br />
          <code>demo@travel.uz</code> / <code>demo1234</code>
        </div>
        <button class="btn btn-soft btn-sm" id="demoFill">${t('profile.demoFill')}</button>
      </div>` : ''}`;

    host.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      current = b.dataset.tab;
      paint();
    }));

    const form = host.querySelector('#authForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = Object.fromEntries(fd.entries());
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span>`;
      try {
        const res = await api.post(`/api/auth/${current}`, payload);
        state.user = res.user;
        applyServerPrefs(res.user);
        await loadFavorites();
        toast(current === 'login' ? t('toast.loggedIn') : t('toast.registered'), 'ok');
        modal.close();
        authSuccessHandler?.(res.user);
        document.dispatchEvent(new CustomEvent('tm:auth', { detail: res.user }));
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = current === 'login' ? t('profile.loginBtn') : t('profile.registerBtn');
      }
    });

    host.querySelector('#demoFill')?.addEventListener('click', () => {
      host.querySelector('input[name=email]').value = 'demo@travel.uz';
      host.querySelector('input[name=password]').value = 'demo1234';
    });
  }
  paint();
}

export function applyServerPrefs(user) {
  if (!user) return;
  state.lang = user.language || state.lang;
  state.theme = user.theme || state.theme;
  state.season = user.season || state.season;
  state.currency = user.currency || state.currency;
  localStorage.setItem('tm_lang', state.lang);
  localStorage.setItem('tm_theme', state.theme);
  localStorage.setItem('tm_season', state.season);
  localStorage.setItem('tm_currency', state.currency);
  applyPrefs();
  document.documentElement.lang = state.lang;
}

export async function logout() {
  try { await api.post('/api/auth/logout'); } catch { /* ignore */ }
  state.user = null;
  state.favorites.clear();
  toast(t('toast.loggedOut'));
  document.dispatchEvent(new CustomEvent('tm:auth', { detail: null }));
}

/* ---------------- trip picker ---------------- */
export async function openTripPicker({ placeId = null, serviceId = null, onAdded } = {}) {
  if (!state.user) return openAuthModal('login');

  const modal = openModal({ title: t('place.addTrip'), size: 'slim', body: '<div class="center" style="padding:26px"><span class="spinner"></span></div>' });
  let trips = [];
  try {
    const res = await api.get('/api/trips');
    trips = res.trips;
  } catch { /* ignore */ }
  await paint();

  async function paint() {
    modal.body.innerHTML = `
      ${trips.length ? `
        <div class="stack" style="gap:8px" id="tripChoices">
          ${trips.map((trip) => `
            <label class="row" style="gap:10px;padding:11px;border:1px solid var(--border);border-radius:12px;cursor:pointer;background:var(--surface)">
              <input type="radio" name="trip" value="${trip.id}" style="accent-color:var(--primary)" ${trip === trips[0] ? 'checked' : ''} />
              <div style="flex:1;min-width:0">
                <strong style="font-size:13px;display:block">${escapeHTML(trip.title)}</strong>
                <small class="muted" style="font-size:11px">${escapeHTML(trip.city || trip.country || '')} · ${trip.items.length} ${t('common.items')}</small>
              </div>
            </label>`).join('')}
        </div>
        <div class="form-grid" style="margin-top:12px">
          <label class="field"><span class="label">${t('place.day')}</span><input class="input" type="number" min="1" max="60" value="1" id="tripDay" /></label>
        </div>
        <button class="btn btn-primary btn-block" id="tripAddBtn" style="margin-top:12px">${t('common.add')}</button>
        <div class="center" style="margin-top:12px"><button class="btn btn-ghost btn-sm" id="tripNewBtn">${icon('plus')} ${t('place.newTrip')}</button></div>
      ` : `<div class="center" style="padding:8px 0 14px">
             <div style="font-size:32px">🎒</div>
             <strong style="display:block;margin-top:6px">${t('place.needTrip')}</strong>
           </div>`}
      <div id="newTripBox" class="${trips.length ? 'hide' : ''}" style="margin-top:${trips.length ? '12px' : '0'}">
        <div class="form-grid">
          <label class="field full"><span class="label">${t('travel.titleLabel')}</span><input class="input" id="newTripTitle" placeholder="${t('travel.titlePlaceholder')}" /></label>
          <label class="field"><span class="label">${t('travel.cityLabel')}</span><input class="input" id="newTripCity" placeholder="${t('common.searchCity')}" /></label>
          <label class="field"><span class="label">${t('travel.start')}</span><input class="input" type="date" id="newTripStart" /></label>
        </div>
        <button class="btn btn-primary btn-block" id="newTripCreate" style="margin-top:10px">${t('place.createAndAdd')}</button>
      </div>`;

    modal.body.querySelector('#tripNewBtn')?.addEventListener('click', () => {
      modal.body.querySelector('#newTripBox').classList.toggle('hide');
    });

    modal.body.querySelector('#tripAddBtn')?.addEventListener('click', async (e) => {
      const tripId = modal.body.querySelector('input[name=trip]:checked')?.value;
      const day = Number(modal.body.querySelector('#tripDay')?.value) || 1;
      if (!tripId) return;
      e.target.disabled = true;
      try {
        await api.post(`/api/trips/${tripId}/items`, { place_id: placeId, service_id: serviceId, day });
        toast(t('place.addedToTrip'), 'ok');
        modal.close();
        onAdded?.();
        document.dispatchEvent(new CustomEvent('tm:trips'));
      } catch (err) {
        toast(err.message, 'error');
        e.target.disabled = false;
      }
    });

    modal.body.querySelector('#newTripCreate')?.addEventListener('click', async (e) => {
      const title = modal.body.querySelector('#newTripTitle').value.trim();
      if (!title) return toast(t('error.fill'), 'error');
      e.target.disabled = true;
      try {
        const { trip } = await api.post('/api/trips', {
          title,
          city: modal.body.querySelector('#newTripCity').value.trim(),
          start_date: modal.body.querySelector('#newTripStart').value || null
        });
        await api.post(`/api/trips/${trip.id}/items`, { place_id: placeId, service_id: serviceId, day: 1 });
        toast(t('place.addedToTrip'), 'ok');
        modal.close();
        onAdded?.();
        document.dispatchEvent(new CustomEvent('tm:trips'));
      } catch (err) {
        toast(err.message, 'error');
        e.target.disabled = false;
      }
    });
  }
}

/* ---------------- global delegated events ---------------- */
export function initComponentEvents() {
  document.addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) {
      e.preventDefault();
      e.stopPropagation();
      toggleFavorite(fav.dataset.fav);
      return;
    }
    const favBtn = e.target.closest('[data-fav-btn]');
    if (favBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleFavorite(favBtn.dataset.favBtn);
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      e.preventDefault();
      copyText(copy.dataset.copy);
      return;
    }
    const addPlace = e.target.closest('[data-add-trip-place]');
    if (addPlace) {
      e.preventDefault();
      openTripPicker({ placeId: Number(addPlace.dataset.addTripPlace) });
      return;
    }
    const addService = e.target.closest('[data-add-trip-service]');
    if (addService) {
      e.preventDefault();
      openTripPicker({ serviceId: Number(addService.dataset.addTripService) });
      return;
    }
    const service = e.target.closest('[data-open-service]');
    if (service && !e.target.closest('a')) {
      e.preventDefault();
      openService(Number(service.dataset.openService));
      return;
    }
    const place = e.target.closest('[data-open-place]');
    if (place) {
      e.preventDefault();
      openPlace(Number(place.dataset.openPlace));
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const card = e.target.closest?.('[data-open-place]');
    if (card && e.target === card) openPlace(Number(card.dataset.openPlace));
  });
}
