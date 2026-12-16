// =========================================================
//  Life’s One True Choice — Trip budget
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, openModal, confirmDialog, money,
  convert, loadRates, fmtNum, dateFmt, locale
} from '../core.js';
import { emptyState, openAuthModal } from '../components.js';

const CATEGORIES = ['hotel', 'food', 'transport', 'tickets', 'shopping', 'other'];
const CAT_EMOJI = { hotel: '🏨', food: '🍽️', transport: '🚕', tickets: '🎟️', shopping: '🛍️', other: '💳' };
const CAT_COLORS = ['#0e7c74', '#d65f8f', '#c9a227', '#2f7fb5', '#7c5cbf', '#8a96a0'];

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export async function renderBudget(view) {
  if (!state.user) {
    view.innerHTML = `
      <div class="view-enter">
        <div class="page-head">
          <div>
            <span class="eyebrow">${t('budget.eyebrow')}</span>
            <h1>${t('budget.title')}</h1>
            <p>${t('budget.subtitle')}</p>
          </div>
        </div>
        <div class="card auth-card center">
          <div style="font-size:44px">💰</div>
          <h2 style="font-size:21px;font-weight:800;margin-top:8px">${t('profile.guest')}</h2>
          <p class="small muted" style="margin-top:6px">${t('profile.guestDesc')}</p>
          <button class="btn btn-primary btn-block mt-3" data-login>${t('profile.login')}</button>
          <button class="btn btn-ghost btn-block mt-2" data-register>${t('profile.register')}</button>
        </div>
      </div>`;
    view.querySelector('[data-login]').onclick = () => openAuthModal('login');
    view.querySelector('[data-register]').onclick = () => openAuthModal('register');
    return;
  }

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('budget.eyebrow')}</span>
          <h1>${t('budget.title')}</h1>
          <p>${t('budget.subtitle')}</p>
        </div>
      </div>
      <div id="budgetBody"></div>
    </div>`;

  const body = view.querySelector('#budgetBody');
  let expenses = [];
  let trips = [];
  let filter = 'all';

  async function load(initial = false) {
    if (initial) {
      body.innerHTML = `<div class="skeleton" style="height:210px;border-radius:22px;margin-bottom:14px"></div><div class="grid g2"><div class="skeleton" style="height:280px"></div><div class="skeleton" style="height:280px"></div></div>`;
    }
    try {
      const [expenseRes, tripRes] = await Promise.all([
        api.get('/api/expenses'),
        api.get('/api/trips')
      ]);
      expenses = expenseRes.expenses;
      trips = tripRes.trips;
      try { await loadRates(); } catch { /* static fallback already loaded */ }
      paint();
    } catch (err) {
      body.innerHTML = emptyState('💰', t('common.error'), err.message,
        `<button class="btn btn-primary btn-sm" id="budgetRetry">${t('common.retry')}</button>`);
      body.querySelector('#budgetRetry')?.addEventListener('click', () => load(true));
    }
  }

  const filtered = () => (filter === 'all' ? expenses : expenses.filter((e) => String(e.trip_id) === String(filter)));

  function totals() {
    const rows = filtered();
    const total = rows.reduce((sum, e) => sum + convert(e.amount, e.currency, state.currency), 0);
    const byCategory = CATEGORIES.map((key, i) => ({
      key,
      color: CAT_COLORS[i],
      emoji: CAT_EMOJI[key],
      total: rows.filter((e) => e.category === key).reduce((sum, e) => sum + convert(e.amount, e.currency, state.currency), 0)
    }));
    const days = new Set(rows.map((e) => e.date)).size || 1;
    return { rows, total, byCategory, days, avg: total / days };
  }

  function paint() {
    const { rows, total, byCategory, days, avg } = totals();
    const nonZero = byCategory.filter((c) => c.total > 0);
    const C = 2 * Math.PI * 52;
    let offset = 0;

    body.innerHTML = `
      <div class="card budget-hero">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div>
            <span class="eyebrow" style="margin-bottom:4px">${t('budget.total')}</span>
            <div class="budget-total"><strong>${money(total, state.currency, { decimals: 2 })}</strong><span>${rows.length} ${t('common.items')}</span></div>
          </div>
          <div class="row" style="gap:7px">
            <select class="select" id="budgetFilter" style="width:190px">
              <option value="all">${t('budget.allTrips')}</option>
              ${trips.map((trip) => `<option value="${trip.id}" ${String(trip.id) === String(filter) ? 'selected' : ''}>${escapeHTML(trip.title)}</option>`).join('')}
            </select>
            <button class="btn btn-primary" id="addExpense">${icon('plus')} ${t('budget.add')}</button>
          </div>
        </div>

        <div class="donut-wrap">
          <div style="position:relative;flex:0 0 auto">
            <svg class="donut" width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
              <circle cx="66" cy="66" r="52" fill="none" stroke="var(--surface-3)" stroke-width="17"></circle>
              ${nonZero.map((c) => {
                const frac = total ? c.total / total : 0;
                const len = frac * C;
                const seg = `<circle cx="66" cy="66" r="52" fill="none" stroke="${c.color}" stroke-width="17" stroke-linecap="butt" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}"></circle>`;
                offset += len;
                return seg;
              }).join('')}
            </svg>
            <div style="position:absolute;inset:0;display:grid;place-content:center;text-align:center;pointer-events:none">
              <strong style="font-size:19px;font-weight:800;line-height:1">${nonZero.length}</strong>
              <small class="muted" style="font-size:9px;letter-spacing:.08em;text-transform:uppercase">${t('common.category')}</small>
            </div>
          </div>
          <div class="legend">
            ${nonZero.length ? nonZero.map((c) => `
              <div class="legend-row">
                <i style="background:${c.color}"></i>
                <span>${c.emoji} ${t('budget.cat.' + c.key)}</span>
                <b>${money(c.total, state.currency, { decimals: 0 })}</b>
              </div>`).join('') : `<p class="small muted">${t('budget.emptyDesc')}</p>`}
          </div>
        </div>

        <div class="row" style="gap:18px;border-top:1px solid var(--border);padding-top:13px">
          <span class="small muted">${t('budget.avgPerDay')}: <strong style="color:var(--text)">${money(avg, state.currency, { decimals: 0 })}</strong></span>
          <span class="small muted">${days} ${t('common.days')}</span>
          <span class="small muted">${t('budget.overview')}</span>
        </div>
      </div>

      <div class="tool-grid mt-3">
        <div class="card tool-card">
          <div class="row" style="justify-content:space-between">
            <h3>${t('budget.recent')}</h3>
            <span class="badge">${rows.length}</span>
          </div>
          <div class="mt-2" id="expenseList">
            ${rows.length ? rows.map((e) => `
              <div class="expense-row">
                <span class="exp-icon">${CAT_EMOJI[e.category] || '💳'}</span>
                <div>
                  <strong>${escapeHTML(e.note || t('budget.cat.' + e.category))}</strong>
                  <small>${dateFmt(e.date)}${e.trip_title ? ' · ' + escapeHTML(e.trip_title) : ''}</small>
                </div>
                <span class="exp-amount">${money(e.amount, e.currency)}</span>
                <button class="icon-btn plain" data-del-expense="${e.id}" title="${t('common.delete')}" style="width:27px;height:27px;color:var(--muted)">${icon('trash')}</button>
              </div>`).join('') : emptyState('🧾', t('budget.empty'), t('budget.emptyDesc'),
                `<button class="btn btn-soft btn-sm" id="addFirstExpense">${icon('plus')} ${t('budget.add')}</button>`)}
          </div>
        </div>

        <div class="stack">
          <div class="card tool-card">
            <h3>${t('budget.byCategory')}</h3>
            <div class="stack" style="gap:0;margin-top:6px">
              ${byCategory.map((c) => `
                <div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border)">
                  <span class="small">${c.emoji} ${t('budget.cat.' + c.key)}</span>
                  <strong class="small">${money(c.total, state.currency, { decimals: 0 })}</strong>
                </div>`).join('')}
            </div>
            <p class="tiny muted mt-2">${t('budget.converted', { cur: state.currency })}</p>
          </div>
          <div class="card tool-card">
            <h3>${t('budget.avgPerDay')}</h3>
            <div class="result-box" style="margin-top:6px"><div class="big">${money(avg, state.currency, { decimals: 0 })}</div><small>${days} ${t('common.days')} · ${rows.length} ${t('common.items')}</small></div>
          </div>
        </div>
      </div>`;

    body.querySelector('#budgetFilter')?.addEventListener('change', (e) => {
      filter = e.target.value;
      paint();
    });
    body.querySelector('#addExpense')?.addEventListener('click', addExpense);
    body.querySelector('#addFirstExpense')?.addEventListener('click', addExpense);
    body.querySelectorAll('[data-del-expense]').forEach((btn) => btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.delExpense);
      const ok = await confirmDialog({ title: t('common.delete'), message: t('budget.deleteConfirm'), confirmText: t('common.delete'), danger: true });
      if (!ok) return;
      try {
        await api.del(`/api/expenses/${id}`);
        toast(t('toast.expenseDeleted'));
        await load();
      } catch (err) { toast(err.message, 'error'); }
    }));
  }

  function addExpense() {
    const currencies = state.currencies.length ? state.currencies : [{ code: state.currency || 'USD', symbol: '' }];
    const defCurrency = currencies.some((c) => c.code === state.currency) ? state.currency : currencies[0].code;
    const modal = openModal({
      title: t('budget.add'),
      size: 'slim',
      body: `
        <form class="stack" id="expenseForm" style="gap:10px">
          <div class="form-grid">
            <label class="field"><span class="label">${t('common.amount')}</span><input class="input" type="number" name="amount" min="0.01" step="any" placeholder="${t('budget.amountPlaceholder')}" required /></label>
            <label class="field"><span class="label">${t('common.currency')}</span><select class="select" name="currency">${currencies.map((c) => `<option value="${c.code}" ${c.code === defCurrency ? 'selected' : ''}>${c.code}${c.symbol ? ' · ' + c.symbol : ''}</option>`).join('')}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="label">${t('common.category')}</span><select class="select" name="category">${CATEGORIES.map((c) => `<option value="${c}">${CAT_EMOJI[c]} ${t('budget.cat.' + c)}</option>`).join('')}</select></label>
            <label class="field"><span class="label">${t('common.date')}</span><input class="input" type="date" name="date" value="${localToday()}" /></label>
          </div>
          <label class="field"><span class="label">${t('budget.expenseFor')}</span><select class="select" name="trip_id"><option value="">${t('budget.noTrip')}</option>${trips.map((trip) => `<option value="${trip.id}" ${String(trip.id) === String(filter) ? 'selected' : ''}>${escapeHTML(trip.title)}</option>`).join('')}</select></label>
          <label class="field"><span class="label">${t('common.note')} <span class="tiny">(${t('common.optional')})</span></span><input class="input" name="note" maxlength="200" placeholder="${t('budget.notePlaceholder')}" /></label>
          <button class="btn btn-primary btn-block" type="submit">${t('common.add')}</button>
        </form>`
    });
    const form = modal.body.querySelector('#expenseForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form).entries());
      const payload = {
        amount: Number(fd.amount),
        currency: fd.currency,
        category: fd.category,
        trip_id: fd.trip_id ? Number(fd.trip_id) : null,
        note: fd.note,
        date: fd.date
      };
      if (!(payload.amount > 0)) return toast(t('error.fill'), 'error');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        await api.post('/api/expenses', payload);
        toast(t('budget.added'), 'ok');
        modal.close();
        await load();
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });
  }

  await load(true);
}
