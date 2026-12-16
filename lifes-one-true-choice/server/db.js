import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(path.join(dataDir, 'travel.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT '#168b83',
    language TEXT NOT NULL DEFAULT 'uz',
    currency TEXT NOT NULL DEFAULT 'USD',
    theme TEXT NOT NULL DEFAULT 'auto',
    season TEXT NOT NULL DEFAULT 'auto',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS countries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name_uz TEXT NOT NULL,
    name_en TEXT NOT NULL,
    name_ru TEXT NOT NULL,
    capital_uz TEXT,
    capital_en TEXT,
    capital_ru TEXT,
    currency TEXT,
    language TEXT,
    population INTEGER,
    timezone TEXT,
    flag TEXT,
    lat REAL,
    lon REAL,
    description_uz TEXT,
    description_en TEXT,
    description_ru TEXT
  );

  CREATE TABLE IF NOT EXISTS places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_id INTEGER REFERENCES countries(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    name_en TEXT,
    name_ru TEXT,
    type TEXT NOT NULL,
    city TEXT,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    description_uz TEXT,
    description_en TEXT,
    description_ru TEXT,
    rating REAL NOT NULL DEFAULT 4.5,
    reviews_count INTEGER NOT NULL DEFAULT 0,
    open_24_7 INTEGER NOT NULL DEFAULT 0,
    free_entry INTEGER NOT NULL DEFAULT 0,
    entrance_fee TEXT,
    address TEXT,
    hours TEXT,
    best_time TEXT,
    featured INTEGER NOT NULL DEFAULT 0,
    hue INTEGER NOT NULL DEFAULT 160
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    country_id INTEGER REFERENCES countries(id) ON DELETE CASCADE,
    city TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    address TEXT,
    phone TEXT,
    hours TEXT,
    price_level INTEGER NOT NULL DEFAULT 2,
    rating REAL NOT NULL DEFAULT 4.3,
    open_24_7 INTEGER NOT NULL DEFAULT 0,
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    country TEXT,
    city TEXT,
    start_date TEXT,
    end_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS trip_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    place_id INTEGER REFERENCES places(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
    day INTEGER NOT NULL DEFAULT 1,
    note TEXT,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, place_id)
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL,
    text TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    trip_id INTEGER REFERENCES trips(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    note TEXT,
    date TEXT NOT NULL DEFAULT (date('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    place_id INTEGER REFERENCES places(id) ON DELETE SET NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS phrases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    uz TEXT NOT NULL,
    ru TEXT NOT NULL,
    en TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS safety (
    country_id INTEGER PRIMARY KEY REFERENCES countries(id) ON DELETE CASCADE,
    police TEXT,
    ambulance TEXT,
    fire TEXT,
    general TEXT,
    embassy_note_uz TEXT,
    embassy_note_en TEXT
  );

  CREATE TABLE IF NOT EXISTS currencies (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    symbol TEXT,
    rate_usd REAL NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_places_country ON places(country_id);
  CREATE INDEX IF NOT EXISTS idx_places_city ON places(city);
  CREATE INDEX IF NOT EXISTS idx_services_city ON services(city);
  CREATE INDEX IF NOT EXISTS idx_services_cat ON services(category);
  CREATE INDEX IF NOT EXISTS idx_reviews_place ON reviews(place_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`);

// --- lightweight migrations for existing databases ---
const placeColumns = db.prepare('PRAGMA table_info(places)').all().map((c) => c.name);
const addPlaceColumn = (name, type) => {
  if (!placeColumns.includes(name)) db.exec(`ALTER TABLE places ADD COLUMN ${name} ${type}`);
};
addPlaceColumn('image_url', 'TEXT');
addPlaceColumn('wiki', 'TEXT');          // English Wikipedia title: photos, audio-guide text
addPlaceColumn('seasons', 'TEXT');       // best seasons: "spring,autumn"
addPlaceColumn('video_id', 'TEXT');
addPlaceColumn('elevation', 'REAL');     // metres above sea level (Open-Meteo, filled at startup)      // optional curated YouTube video id

// Cache for external media (Wikipedia text, Commons photos, YouTube results)
db.exec(`
  CREATE TABLE IF NOT EXISTS media_cache (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

export function cacheGet(key, maxAgeMs) {
  const row = db.prepare('SELECT data, updated_at FROM media_cache WHERE key = ?').get(key);
  if (!row || Date.now() - row.updated_at > maxAgeMs) return null;
  try { return JSON.parse(row.data); } catch { return null; }
}

export function cacheSet(key, value) {
  db.prepare(`INSERT INTO media_cache (key, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
    .run(key, JSON.stringify(value), Date.now());
}

export function getMeta(key, fallback = null) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setMeta(key, value) {
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value));
}
