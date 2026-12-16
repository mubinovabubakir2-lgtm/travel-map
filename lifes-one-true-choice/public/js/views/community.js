// =========================================================
//  Life’s One True Choice — Community feed
// =========================================================

import {
  api, state, t, icon, escapeHTML, toast, timeAgo, fmtNum, openModal,
  confirmDialog, starsHTML, L, TYPE_EMOJI, debounce, shareOrCopy
} from '../core.js';
import {
  emptyState, openAuthModal, openPlace, placeCardHTML
} from '../components.js';

export async function renderCommunity(view) {
  view.innerHTML = `<div class="view-enter"><div class="skeleton" style="height:120px;border-radius:22px;margin-bottom:16px"></div><div class="grid g2"><div class="skeleton" style="height:300px"></div><div class="skeleton" style="height:300px"></div></div></div>`;

  let posts = [];
  let places = [];
  let reviews = [];
  try {
    const [postRes, placeRes, reviewRes] = await Promise.all([
      api.get('/api/posts?limit=40'),
      api.get('/api/places?limit=200'),
      api.get('/api/reviews?limit=8')
    ]);
    posts = postRes.posts;
    places = placeRes.places;
    reviews = reviewRes.reviews;
  } catch (err) {
    view.innerHTML = `<div class="view-enter">${emptyState('💬', t('common.error'), err.message,
      `<button class="btn btn-primary btn-sm" onclick="location.reload()">${t('common.retry')}</button>`)}</div>`;
    return;
  }

  const placesById = new Map(places.map((p) => [p.id, p]));
  const topPlaces = [...places].sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 6);
  let selectedPlace = null;

  view.innerHTML = `
    <div class="view-enter">
      <div class="page-head">
        <div>
          <span class="eyebrow">${t('community.eyebrow')}</span>
          <h1>${t('community.title')}</h1>
          <p>${t('community.subtitle')}</p>
        </div>
        <button class="btn btn-primary" id="newPostBtn">${icon('plus')} ${t('community.newPost')}</button>
      </div>

      <div class="tool-grid">
        <div class="stack">
          ${state.user ? composerHTML() : guestComposerHTML()}
          <div id="postFeed" class="stack"></div>
        </div>
        <div class="stack">
          <div class="card tool-card">
            <div class="row" style="justify-content:space-between"><h3>${t('community.topPlaces')}</h3><span class="badge primary">${topPlaces.length}</span></div>
            <div class="stack mt-2" style="gap:6px">
              ${topPlaces.map((p) => `
                <button class="map-item" data-open-place="${p.id}" style="width:100%;text-align:left">
                  <div class="map-thumb" style="--hue:${p.hue || 168};width:45px;height:45px;font-size:19px">${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" loading="lazy" onerror="this.remove()" />` : (TYPE_EMOJI[p.type] || '📍')}</div>
                  <div class="map-item-body">
                    <strong>${escapeHTML(L(p))}</strong>
                    <small>${escapeHTML(p.city || '')} · ★ ${Number(p.rating).toFixed(1)}</small>
                  </div>
                </button>`).join('')}
            </div>
          </div>

          <div class="card tool-card">
            <div class="row" style="justify-content:space-between"><h3>${t('community.reviews')}</h3><span class="badge">${reviews.length}</span></div>
            <div class="mt-2">
              ${reviews.length ? reviews.map((r) => `
                <div class="review" style="padding:9px 0">
                  <span class="avatar" style="width:30px;height:30px;font-size:11px;background:${escapeHTML(r.avatar_color)}">${escapeHTML(r.author.slice(0, 1).toUpperCase())}</span>
                  <div>
                    <div class="review-head"><strong>${escapeHTML(r.author)}</strong><small>${timeAgo(r.created_at)}</small></div>
                    <div class="row" style="gap:5px;margin-top:1px">${starsHTML(r.rating, 10)}<span class="tiny muted">${escapeHTML(r.place_name || '')}</span></div>
                    <p style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHTML(r.text || '')}</p>
                  </div>
                </div>`).join('') : `<p class="small muted">${t('community.noReviews')}</p>`}
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const feed = view.querySelector('#postFeed');

  function composerHTML() {
    return `
      <div class="card tool-card" id="composer">
        <div class="row" style="align-items:flex-start;gap:10px">
          <span class="avatar" style="background:${escapeHTML(state.user.avatar_color)}">${escapeHTML(state.user.name.slice(0, 1).toUpperCase())}</span>
          <div style="flex:1;min-width:0">
            <strong class="small">${escapeHTML(state.user.name)}</strong>
            <textarea class="textarea" id="postText" maxlength="1000" placeholder="${t('community.placeholder')}" style="min-height:88px;margin-top:6px"></textarea>
            <div class="row" style="justify-content:space-between;margin-top:8px">
              <div class="row" style="gap:6px">
                <button class="btn btn-ghost btn-sm" id="attachPlaceBtn">${icon('mapPin')} ${t('community.attachPlace')}</button>
                <span id="attachedPlace"></span>
              </div>
              <button class="btn btn-primary btn-sm" id="postBtn">${icon('send')} ${t('community.post')}</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function guestComposerHTML() {
    return `
      <div class="card tool-card center" id="composer">
        <div style="font-size:30px">✍️</div>
        <p class="small muted" style="margin-top:4px">${t('community.loginToPost')}</p>
        <button class="btn btn-primary btn-sm mt-2" id="guestLogin">${t('profile.login')}</button>
      </div>`;
  }

  function paintPosts() {
    if (!posts.length) {
      feed.innerHTML = emptyState('💬', t('community.empty'), '',
        state.user ? '' : `<button class="btn btn-primary btn-sm" id="emptyLogin">${t('profile.login')}</button>`);
      feed.querySelector('#emptyLogin')?.addEventListener('click', () => openAuthModal('login'));
      return;
    }
    feed.innerHTML = posts.map(postCard).join('');
    bindPosts();
  }

  function placeOf(post) {
    if (!post.place_id) return null;
    return placesById.get(post.place_id) || null;
  }

  function postCard(post) {
    const place = placeOf(post);
    const placeName = place ? L(place) : (post.place_name || '');
    return `
      <article class="card post" data-post="${post.id}">
        <div class="post-head">
          <span class="avatar" style="background:${escapeHTML(post.avatar_color)}">${escapeHTML((post.author || '?').slice(0, 1).toUpperCase())}</span>
          <div>
            <strong>${escapeHTML(post.author)}</strong>
            <small>${timeAgo(post.created_at)}${place ? ' · ' + escapeHTML(place.city || '') : ''}</small>
          </div>
          ${state.user && state.user.id === post.user_id ? `<button class="icon-btn plain" data-del-post="${post.id}" title="${t('common.delete')}" style="margin-left:auto;width:30px;height:30px;color:var(--muted)">${icon('trash')}</button>` : ''}
        </div>
        <div class="post-body">${escapeHTML(post.text)}</div>
        ${place ? `<button class="post-place" data-open-place="${place.id}">${icon('mapPin')} ${escapeHTML(placeName)} · ${escapeHTML(place.city || '')}</button>` : ''}
        <div class="post-actions">
          <button class="like-btn ${post.liked ? 'on' : ''}" data-like="${post.id}">
            ${icon('heart')} <span data-like-count>${fmtNum(post.likes)}</span> ${t('community.like')}
          </button>
          <span class="spacer"></span>
          <button class="icon-btn plain" data-share-post="${post.id}" title="${t('common.share')}" style="width:30px;height:30px;color:var(--muted)">${icon('share')}</button>
        </div>
      </article>`;
  }

  function bindPosts() {
    feed.querySelectorAll('[data-like]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!state.user) return openAuthModal('login');
      const post = posts.find((p) => p.id === Number(btn.dataset.like));
      if (!post) return;
      btn.disabled = true;
      try {
        const res = await api.post(`/api/posts/${post.id}/like`);
        post.liked = res.liked;
        post.likes = res.likes;
        btn.classList.toggle('on', res.liked);
        btn.querySelector('[data-like-count]').textContent = fmtNum(res.likes);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    }));

    feed.querySelectorAll('[data-share-post]').forEach((btn) => btn.addEventListener('click', () => {
      const post = posts.find((p) => p.id === Number(btn.dataset.sharePost));
      if (!post) return;
      shareOrCopy({
        title: t('community.title'),
        text: `${post.author}: ${post.text}`,
        url: `${location.origin}${location.pathname}#/community`
      });
    }));

    feed.querySelectorAll('[data-del-post]').forEach((btn) => btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.delPost);
      const ok = await confirmDialog({ title: t('common.delete'), message: t('community.deleteConfirm'), confirmText: t('common.delete'), danger: true });
      if (!ok) return;
      try {
        await api.del(`/api/posts/${id}`);
        posts = posts.filter((p) => p.id !== id);
        btn.closest('[data-post]')?.remove();
        toast(t('community.deleted'));
        if (!posts.length) paintPosts();
      } catch (err) {
        toast(err.message, 'error');
      }
    }));
  }

  function attachPlace() {
    const modal = openModal({
      title: t('community.attachPlace'),
      size: 'slim',
      body: `
        <input class="input" id="attachSearch" type="search" placeholder="${t('community.searchPlace')}" />
        <div class="stack" id="attachList" style="gap:6px;margin-top:10px;max-height:340px;overflow-y:auto"></div>`
    });
    const search = modal.body.querySelector('#attachSearch');
    const list = modal.body.querySelector('#attachList');
    const paint = (q = '') => {
      const query = q.toLowerCase().trim();
      const rows = places.filter((p) => !query || `${p.name} ${p.name_en || ''} ${p.name_ru || ''} ${p.city || ''}`.toLowerCase().includes(query));
      list.innerHTML = rows.length ? rows.slice(0, 50).map((p) => `
        <button class="row" data-pick="${p.id}" style="width:100%;text-align:left;gap:9px;padding:8px;border-radius:10px;border:1px solid var(--border);background:var(--surface)">
          <span class="map-thumb" style="width:38px;height:38px;font-size:17px;--hue:${p.hue || 168}">${p.image_url ? `<img src="${escapeHTML(p.image_url)}" alt="" loading="lazy" onerror="this.remove()" />` : (TYPE_EMOJI[p.type] || '📍')}</span>
          <div style="flex:1;min-width:0;display:grid;line-height:1.25">
            <strong style="font-size:12.5px">${escapeHTML(L(p))}</strong>
            <small class="muted" style="font-size:10.5px">${escapeHTML(p.city || '')}</small>
          </div>
        </button>`).join('') : `<p class="small muted center" style="padding:14px">${t('common.noResults')}</p>`;
    };
    paint();
    search.addEventListener('input', debounce((e) => paint(e.target.value), 120));
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick]');
      if (!btn) return;
      selectedPlace = placesById.get(Number(btn.dataset.pick)) || null;
      const holder = view.querySelector('#attachedPlace');
      if (holder) {
        holder.innerHTML = selectedPlace
          ? `<span class="post-place" style="padding:4px 8px">${icon('mapPin')} ${escapeHTML(L(selectedPlace))}<button data-remove-attach style="display:inline-flex;margin-left:4px">${icon('x')}</button></span>`
          : '';
        holder.querySelector('[data-remove-attach]')?.addEventListener('click', (ev) => {
          ev.preventDefault();
          selectedPlace = null;
          holder.innerHTML = '';
        });
      }
      modal.close();
    });
  }

  function bindComposer() {
    const postBtn = view.querySelector('#postBtn');
    const textEl = view.querySelector('#postText');
    const attachBtn = view.querySelector('#attachPlaceBtn');
    const guestLogin = view.querySelector('#guestLogin');

    guestLogin?.addEventListener('click', () => openAuthModal('login'));
    attachBtn?.addEventListener('click', attachPlace);

    if (!postBtn) return;
    postBtn.addEventListener('click', async () => {
      const text = textEl.value.trim();
      if (!text) return toast(t('error.fill'), 'error');
      postBtn.disabled = true;
      try {
        const res = await api.post('/api/posts', { text, place_id: selectedPlace?.id || null });
        posts.unshift({ ...res.post, likes: 0, liked: 0 });
        selectedPlace = null;
        textEl.value = '';
        const holder = view.querySelector('#attachedPlace');
        if (holder) holder.innerHTML = '';
        toast(t('community.posted'), 'ok');
        paintPosts();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        postBtn.disabled = false;
      }
    });
  }

  view.querySelector('#newPostBtn').addEventListener('click', () => {
    if (!state.user) return openAuthModal('login');
    view.querySelector('#postText')?.focus();
    view.querySelector('#composer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  bindComposer();
  paintPosts();
}
