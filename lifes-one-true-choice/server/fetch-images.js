// =========================================================
//  Life’s One True Choice v2 — joylar uchun haqiqiy rasmlarni Wikipedia'dan olish
//  Ishlatish: npm run images   (qayta ishga tushirish xavfsiz)
// =========================================================
import { db } from './db.js';

const UA = 'LifesOneTrueChoice/2.0 (educational travel app)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, attempt = 0) {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
  if (res.status === 429 && attempt < 3) {
    await sleep(2000 * (attempt + 1));
    return getJSON(url, attempt + 1);
  }
  if (!res.ok) return null;
  return res.json();
}

async function wikiSearchThumb(query) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: query, gsrlimit: '1',
    prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '1000'
  });
  const data = await getJSON(url);
  const pages = Object.values(data?.query?.pages || {});
  return pages.find((p) => p.thumbnail?.source)?.thumbnail.source || null;
}

const update = db.prepare('UPDATE places SET image_url = ? WHERE id = ?');

export async function enrichImages({ log = console.log } = {}) {
  const places = db.prepare("SELECT id, name, name_en, city, wiki FROM places WHERE image_url IS NULL OR image_url = ''").all();
  let found = 0;
  let missing = 0;

  // One request per 20 titles keeps us well inside Wikimedia's rate limits.
  const pending = [];
  for (let i = 0; i < places.length; i += 20) {
    const chunk = places.slice(i, i + 20);
    const titles = chunk.map((p) => p.wiki || p.name_en || p.name);
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'pageimages', piprop: 'thumbnail',
      pithumbsize: '1000', redirects: '1', titles: titles.join('|')
    });
    let data = null;
    try { data = await getJSON(url); } catch (err) { log(`! batch: ${err.message}`); }
    const alias = new Map();
    for (const n of [...(data?.query?.normalized || []), ...(data?.query?.redirects || [])]) alias.set(n.from, n.to);
    const thumbs = new Map((data?.query?.pages || []).filter((p) => p.thumbnail?.source).map((p) => [p.title, p.thumbnail.source]));
    chunk.forEach((place, idx) => {
      let title = titles[idx];
      for (let k = 0; k < 3 && alias.has(title); k++) title = alias.get(title);
      const image = thumbs.get(title);
      if (image) { update.run(image, place.id); found += 1; log(`✓ ${titles[idx]}`); }
      else pending.push(place);
    });
    await sleep(800);
  }

  for (const place of pending) {
    let image = null;
    try { image = await wikiSearchThumb(`${place.name_en || place.name} ${place.city || ''}`.trim()); } catch { /* ignore */ }
    if (image) { update.run(image, place.id); found += 1; log(`✓ ${place.name_en} (qidiruv)`); }
    else { missing += 1; log(`✗ ${place.name_en || place.name} (rasm topilmadi)`); }
    await sleep(800);
  }
  return { found, missing };
}

if (process.argv[1] && process.argv[1].endsWith('fetch-images.js')) {
  const { found, missing } = await enrichImages();
  console.log(`\nTayyor: ${found} ta rasm qo'shildi, ${missing} ta topilmadi.`);
}
