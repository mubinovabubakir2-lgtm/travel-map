// =========================================================
//  TRAVEL MAP — fetch real photos for places from Wikipedia
//  Usage: npm run images   (safe to re-run, only fills missing)
// =========================================================
import { db } from './db.js';

const UA = 'TravelMapDemo/1.0 (local development; contact: demo@travel.uz)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wikiThumb(title) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('format', 'json');
  url.searchParams.set('prop', 'pageimages');
  url.searchParams.set('piprop', 'thumbnail');
  url.searchParams.set('pithumbsize', '800');
  url.searchParams.set('redirects', '1');
  url.searchParams.set('titles', title);

  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  return pages.find((p) => p.thumbnail?.source)?.thumbnail.source || null;
}

async function wikiSearchThumb(query) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('format', 'json');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrsearch', query);
  url.searchParams.set('gsrlimit', '1');
  url.searchParams.set('prop', 'pageimages');
  url.searchParams.set('piprop', 'thumbnail');
  url.searchParams.set('pithumbsize', '800');

  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  return pages.find((p) => p.thumbnail?.source)?.thumbnail.source || null;
}

const update = db.prepare('UPDATE places SET image_url = ? WHERE id = ?');

// Some English titles resolve to a map/flag or nothing at all.
const OVERRIDES = {
  'Meteora Monasteries': 'Meteora',
  'Christ the Redeemer': 'Christ the Redeemer (statue)',
  'Santorini': 'Oia, Greece',
  'Goa Beaches': 'Palolem Beach'
};

export async function enrichImages({ fix = false, log = console.log } = {}) {
  const places = fix
    ? db.prepare(`SELECT id, name, name_en, city FROM places WHERE name_en IN (${Object.keys(OVERRIDES).map(() => '?').join(',')})`).all(...Object.keys(OVERRIDES))
    : db.prepare('SELECT id, name, name_en, city FROM places WHERE image_url IS NULL OR image_url = \'\'').all();

  let found = 0;
  let missing = 0;

  for (const place of places) {
    const title = OVERRIDES[place.name_en] || place.name_en || place.name;
    let image = null;
    try {
      image = await wikiThumb(title);
      if (!image) image = await wikiThumb(`${title} ${place.city || ''}`.trim());
      if (!image) image = await wikiSearchThumb(`${title} ${place.city || ''}`.trim());
    } catch (err) {
      log(`! ${title}: ${err.message}`);
    }
    if (image) {
      update.run(image, place.id);
      found += 1;
      log(`✓ ${title} → ${image}`);
    } else {
      missing += 1;
      log(`✗ ${title} (rasm topilmadi)`);
    }
    await sleep(150);
  }
  return { found, missing };
}

if (process.argv[1] && process.argv[1].endsWith('fetch-images.js')) {
  const fix = process.argv.includes('--fix');
  const { found, missing } = await enrichImages({ fix });
  console.log(`\nTayyor: ${found} ta rasm qo'shildi, ${missing} ta topilmadi.`);
}
