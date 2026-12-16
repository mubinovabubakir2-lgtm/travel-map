// =========================================================
//  Life’s One True Choice — O'zingizni sinang:
//  kasbni tanlash → usta yonida 1 kun → kunga yozilish
// =========================================================

import {
  api, state, t, icon, escapeHTML, openModal, confirmDialog, toast,
  money, convert, loadRates, monthDay, weekdayShort
} from '../core.js';
import { emptyState, openAuthModal } from '../components.js';
import { CRAFT_PHOTOS } from '../craft-photos.js';

const LANG_INDEX = { uz: 0, ru: 1, en: 2 };
const FLAGS = { UZ: '🇺🇿', KZ: '🇰🇿', KG: '🇰🇬', TJ: '🇹🇯', TM: '🇹🇲' };
const HOURS = ['09:30', '11:00', '13:00', '14:00', '17:00'];

// Server matnlari [uz, ru, en] ko'rinishida keladi.
const tr = (list) => list?.[LANG_INDEX[state.lang]] ?? list?.[0] ?? '';

// Kurslar yuklanmagan bo'lsa, noto'g'ri summa ko'rsatmaslik uchun dollarda qoladi.
const price = (usd) => (state.rates?.[state.currency]
  ? money(convert(usd, 'USD', state.currency), state.currency, { decimals: 0 })
  : money(usd, 'USD'));

const errorText = (err) => {
  const text = err.code ? t(`crafts.err.${err.code}`) : '';
  return text && !text.startsWith('crafts.err.') ? text : (err.message || t('common.error'));
};

function coverHTML(craft, cls) {
  const photo = CRAFT_PHOTOS[craft.id];
  return `<div class="${cls}">
    <span class="craft-emoji">${craft.emoji}</span>
    ${photo ? `<img src="${escapeHTML(photo.src)}" alt="" loading="lazy" onerror="this.remove()" />` : ''}
  </div>`;
}

function cardHTML(craft) {
  return `
    <button class="craft-card" data-craft="${craft.id}">
      ${coverHTML(craft, 'craft-cover')}
      <span class="craft-body">
        <strong>${craft.emoji} ${escapeHTML(tr(craft.job))}</strong>
        <small>${FLAGS[craft.country] || ''} ${escapeHTML(tr(craft.city))}</small>
        <span class="craft-about">${escapeHTML(tr(craft.about))}</span>
        <span class="craft-foot">
          <span class="badge">${t(`crafts.level.${craft.level}`)}</span>
          <b>${escapeHTML(price(craft.price))}</b>
        </span>
      </span>
    </button>`;
}

function bookingHTML(booking, craft) {
  if (!craft) return '';
  return `
    <div class="card craft-booking">
      <span class="craft-booking-emoji">${craft.emoji}</span>
      <div>
        <strong>${escapeHTML(tr(craft.job))}</strong>
        <small>${weekdayShort(booking.date)}, ${monthDay(booking.date, { long: true })} · ${HOURS[0]} · ${escapeHTML(tr(craft.city))} · ${t('crafts.peopleCount', { n: booking.people })}</small>
      </div>
      ${booking.past
        ? ''
        : `<button class="btn btn-ghost btn-sm" data-cancel-booking="${booking.id}">${t('common.cancel')}</button>`}
    </div>`;
}

export async function renderCrafts(view, params = {}) {
  const [{ crafts }, mine] = await Promise.all([
    api.get('/api/crafts'),
    state.user ? api.get('/api/crafts/bookings') : { bookings: [] },
    loadRates().catch(() => {})
  ]);
  const byId = new Map(crafts.map((c) => [c.id, c]));
  const countries = [...new Set(crafts.map((c) => c.country))];
  let bookings = mine.bookings;
  let country = '';

  view.innerHTML = `
    <div class="crafts">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('crafts.eyebrow')}</span>
          <h1>${t('crafts.title')}</h1>
          <p>${t('crafts.subtitle')}</p>
        </div>
        <button class="btn btn-primary" data-random>${icon('sparkles')} ${t('crafts.random')}</button>
      </div>
      <p class="craft-demo">${icon('info')} ${t('crafts.demo')}</p>
      <section data-mine></section>
      <div class="section-title"><h2>${t('crafts.choose')}</h2></div>
      <div class="chips" data-countries></div>
      <div class="craft-grid" data-grid></div>
    </div>`;

  const mineEl = view.querySelector('[data-mine]');
  const chipsEl = view.querySelector('[data-countries]');
  const gridEl = view.querySelector('[data-grid]');

  const paintMine = () => {
    mineEl.innerHTML = bookings.length
      ? `<div class="section-title"><h2>${t('crafts.mine')}</h2></div>
         <div class="stack craft-mine">${bookings.map((b) => bookingHTML(b, byId.get(b.craft))).join('')}</div>`
      : '';
  };
  const paintGrid = () => {
    chipsEl.innerHTML = ['', ...countries].map((code) =>
      `<button class="chip ${code === country ? 'active' : ''}" data-country="${code}">${code ? `${FLAGS[code]} ${t(`crafts.country.${code}`)}` : t('common.all')}</button>`).join('');
    gridEl.innerHTML = crafts.filter((c) => !country || c.country === country).map(cardHTML).join('');
  };
  const refreshMine = async () => {
    bookings = (await api.get('/api/crafts/bookings')).bookings;
    paintMine();
  };

  chipsEl.onclick = (e) => {
    const chip = e.target.closest('[data-country]');
    if (!chip) return;
    country = chip.dataset.country;
    paintGrid();
  };
  gridEl.onclick = (e) => {
    const card = e.target.closest('[data-craft]');
    if (card) openCraft(card.dataset.craft, refreshMine);
  };
  view.querySelector('[data-random]').onclick = () => {
    openCraft(crafts[Math.floor(Math.random() * crafts.length)].id, refreshMine);
  };
  mineEl.onclick = async (e) => {
    const btn = e.target.closest('[data-cancel-booking]');
    if (!btn) return;
    const ok = await confirmDialog({ message: t('crafts.cancelAsk'), confirmText: t('crafts.cancelYes'), danger: true });
    if (!ok) return;
    try {
      await api.del(`/api/crafts/bookings/${btn.dataset.cancelBooking}`);
      toast(t('crafts.cancelled'), 'ok');
      await refreshMine();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  paintMine();
  paintGrid();
  if (byId.has(params.craft)) openCraft(params.craft, refreshMine);
}

async function openCraft(id, onBooked) {
  const modal = openModal({
    size: 'wide craft-modal',
    body: '<div style="padding:40px;display:grid;place-items:center"><span class="spinner"></span></div>'
  });

  let data;
  try {
    data = await api.get(`/api/crafts/${encodeURIComponent(id)}`);
  } catch (err) {
    modal.body.innerHTML = emptyState('🧰', t('error.notFound'), errorText(err));
    return;
  }

  const { craft } = data;
  const photo = CRAFT_PHOTOS[craft.id];
  const [first, second, third] = craft.steps.map(tr);
  const program = [first, second, t('crafts.lunch'), third, t('crafts.finish')];
  let date = null;
  let people = 1;

  modal.body.innerHTML = `
    <div class="craft-hero">
      ${coverHTML(craft, 'craft-cover')}
      <button class="icon-btn" data-close aria-label="${t('common.close')}">${icon('x')}</button>
    </div>
    ${photo ? `<p class="craft-credit">${t('crafts.illustrative')} © ${escapeHTML(photo.author)} · ${escapeHTML(photo.license)} · <a href="${escapeHTML(photo.page)}" target="_blank" rel="noopener">Commons</a></p>` : ''}
    <div class="pd-title"><div>
      <h2>${craft.emoji} ${escapeHTML(tr(craft.job))}</h2>
      <p>${FLAGS[craft.country] || ''} ${escapeHTML(tr(craft.city))} · ${t(`crafts.country.${craft.country}`)}</p>
    </div></div>
    <p class="pd-desc">${escapeHTML(tr(craft.about))}</p>

    <div class="craft-cols">
      <div>
        <h3 class="craft-h">${t('crafts.program')}</h3>
        <ol class="craft-program">${program.map((step, i) => `<li><time>${HOURS[i]}</time><span>${escapeHTML(step)}</span></li>`).join('')}</ol>
        <ul class="craft-facts">
          <li>${icon('bookmark')} <span>${t('crafts.take')}: <b>${escapeHTML(tr(craft.take))}</b></span></li>
          <li>${icon('users')} <span>${t('crafts.group', { n: craft.seats })}</span></li>
          <li>${icon('user')} <span>${t('crafts.age', { n: craft.minAge })}</span></li>
          <li>${icon('check')} <span>${t('crafts.included')}</span></li>
        </ul>
        <a class="btn btn-ghost btn-sm" href="https://www.google.com/maps/search/?api=1&query=${craft.lat},${craft.lon}" target="_blank" rel="noopener">${icon('mapPin')} ${t('crafts.onMap')}</a>
      </div>
      <form class="craft-form">
        <h3 class="craft-h">${t('crafts.pickDay')}</h3>
        <div class="craft-days" data-days></div>
        <div class="craft-people">
          <span>${t('crafts.people')}</span>
          <button type="button" class="icon-btn" data-step="-1" aria-label="−1">−</button>
          <output data-people>1</output>
          <button type="button" class="icon-btn" data-step="1" aria-label="+1">+</button>
        </div>
        <textarea class="textarea" name="note" maxlength="300" placeholder="${t('crafts.note')}" aria-label="${t('crafts.note')}"></textarea>
        <div class="craft-total"><span>${t('crafts.total')}</span><strong data-total></strong></div>
        <button class="btn btn-primary btn-lg btn-block" type="submit" data-submit></button>
        <p class="tiny muted">${t('crafts.demo')}</p>
      </form>
    </div>`;

  const $ = (sel) => modal.body.querySelector(sel);
  const dayOf = () => data.days.find((d) => d.date === date);
  const maxPeople = () => dayOf()?.left ?? craft.seats;

  const paintDays = () => {
    $('[data-days]').innerHTML = data.days.map((d) => {
      const busy = data.busy.includes(d.date);
      const label = busy ? t('crafts.busy') : d.left ? t('crafts.left', { n: d.left }) : t('crafts.full');
      return `<button type="button" data-date="${d.date}" class="${d.date === date ? 'active' : ''}" aria-pressed="${d.date === date}" ${busy || !d.left ? 'disabled' : ''}>
        <small>${weekdayShort(d.date)}</small><strong>${monthDay(d.date)}</strong><small>${label}</small></button>`;
    }).join('');
  };
  const paintForm = () => {
    people = Math.max(1, Math.min(people, maxPeople()));
    $('[data-people]').textContent = people;
    $('[data-total]').textContent = price(craft.price * people);
    $('[data-step="-1"]').disabled = people <= 1;
    $('[data-step="1"]').disabled = people >= maxPeople();
    $('[data-submit]').disabled = !date;
    $('[data-submit]').textContent = !date ? t('crafts.pickDay') : state.user ? t('crafts.book') : t('crafts.loginToBook');
  };

  $('[data-days]').onclick = (e) => {
    const btn = e.target.closest('[data-date]');
    if (!btn || btn.disabled) return;
    date = btn.dataset.date;
    $('[data-days] .active')?.classList.remove('active');
    $('[data-days] [aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    paintForm();
  };
  modal.body.querySelectorAll('[data-step]').forEach((btn) => {
    btn.onclick = () => { people += Number(btn.dataset.step); paintForm(); };
  });

  $('form').onsubmit = async (e) => {
    e.preventDefault();
    if (!date) return;
    if (!state.user) {
      // Kirgandan keyin sahifa qayta chiziladi va shu kasb yana ochiladi.
      history.replaceState(null, '', `#/crafts?craft=${craft.id}`);
      openAuthModal('login');
      return;
    }
    $('[data-submit]').disabled = true;
    try {
      await api.post(`/api/crafts/${craft.id}/bookings`, { date, people, note: $('[name=note]').value });
      modal.close();
      toast(t('crafts.booked', { job: tr(craft.job), date: monthDay(date, { long: true }) }), 'ok');
      await onBooked();
    } catch (err) {
      toast(errorText(err), 'error');
      // Joylar o'zgargan bo'lishi mumkin: kunlarni yangilaymiz.
      const fresh = await api.get(`/api/crafts/${craft.id}`).catch(() => null);
      if (fresh) {
        data = fresh;
        if (!dayOf()?.left || data.busy.includes(date)) date = null;
        paintDays();
      }
      paintForm();
    }
  };

  paintDays();
  paintForm();
}
