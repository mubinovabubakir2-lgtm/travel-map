// =========================================================
//  "O'zingizni sinang" — kasbni tanlab, usta yonida 1 kun ishlab ko'rish
//  Kasblar ro'yxati shu faylda (DEMO ma'lumot), yozilishlar esa bazada saqlanadi.
// =========================================================

import { db } from './db.js';
import { currentUser, requireUser } from './auth.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS craft_bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    craft TEXT NOT NULL,
    date TEXT NOT NULL,
    people INTEGER NOT NULL DEFAULT 1,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'booked',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_craft_bookings_day ON craft_bookings(craft, date, status);
  CREATE INDEX IF NOT EXISTS idx_craft_bookings_user ON craft_bookings(user_id, date);
`);

const DAYS_AHEAD = 30;

// Matnlar: [o'zbekcha, русский, english]. closed: dam olish kunlari (0 = yakshanba).
// steps: ertalab, tushdan oldin, tushdan keyin bajariladigan ishlar.
const CRAFTS = [
  {
    id: 'pottery', emoji: '🏺', country: 'UZ', lat: 40.3567, lon: 71.2847, price: 25, seats: 6, level: 1, minAge: 7, closed: [0],
    job: ['Kulol', 'Гончар', 'Potter'],
    city: ['Rishton', 'Риштан', 'Rishtan'],
    about: [
      'Loyni charxda aylantirib, o‘z qo‘lingiz bilan piyola yasaysiz va uni Rishtonning moviy naqshlari bilan bezaysiz.',
      'Вы сделаете пиалу на гончарном круге и распишете её голубыми риштанскими узорами.',
      'Throw your own tea bowl on the wheel and paint it with Rishtan’s blue patterns.'
    ],
    steps: [
      ['Loyni pishitish va charxga o‘rganish', 'Подготовка глины и знакомство с кругом', 'Preparing the clay and getting to know the wheel'],
      ['Charxda piyola yoki kosa yasash', 'Изготовление пиалы или чаши на круге', 'Throwing a tea bowl on the wheel'],
      ['Tayyor sopolga naqsh chizish', 'Роспись готовой керамики', 'Painting a pattern on fired ceramic']
    ],
    take: ['O‘zingiz bezagan piyola', 'Пиала с вашей росписью', 'The bowl you painted']
  },
  {
    id: 'bread', emoji: '🫓', country: 'UZ', lat: 39.6547, lon: 66.9758, price: 15, seats: 5, level: 1, minAge: 10, closed: [],
    job: ['Novvoy', 'Пекарь', 'Tandoor baker'],
    city: ['Samarqand', 'Самарканд', 'Samarkand'],
    about: [
      'Xamir qorasiz, chekich bilan naqsh bosasiz va nonni qizigan tandirga yopasiz.',
      'Вы замесите тесто, нанесёте узор чекичем и посадите лепёшку в раскалённый тандыр.',
      'Knead the dough, stamp it with a chekich and slap the bread onto the wall of a hot tandoor.'
    ],
    steps: [
      ['Xamir qorish va zuvala tutish', 'Замес теста и формовка', 'Kneading and shaping the dough'],
      ['Chekich bilan naqsh bosish, tandirni qizdirish', 'Узоры чекичем и розжиг тандыра', 'Stamping patterns and firing the tandoor'],
      ['Nonni tandirga yopish va uzish', 'Выпечка лепёшек в тандыре', 'Baking in the tandoor']
    ],
    take: ['O‘zingiz yopgan issiq nonlar', 'Горячие лепёшки вашей выпечки', 'Hot bread you baked yourself']
  },
  {
    id: 'silk', emoji: '🧵', country: 'UZ', lat: 40.4714, lon: 71.7247, price: 28, seats: 4, level: 2, minAge: 12, closed: [0],
    job: ['Atlas to‘quvchi', 'Ткач шёлка', 'Silk ikat weaver'],
    city: ['Marg‘ilon', 'Маргилан', 'Margilan'],
    about: [
      'Pilladan ip olishni ko‘rasiz, abr naqshini bog‘laysiz va yog‘och dastgohda atlas to‘qiysiz.',
      'Вы увидите, как разматывают кокон, свяжете узор абр и поработаете за деревянным станком.',
      'See silk reeled from cocoons, tie an abr pattern and weave at a wooden loom.'
    ],
    steps: [
      ['Pilladan ipak ip olish', 'Размотка шёлка из кокона', 'Reeling silk from cocoons'],
      ['Iplarni abr usulida bog‘lash va bo‘yash', 'Перевязка и окраска нитей в технике абр', 'Tying and dyeing threads the abr way'],
      ['Dastgohda bir bo‘lak mato to‘qish', 'Ткачество отреза на станке', 'Weaving a strip on the loom']
    ],
    take: ['O‘zingiz to‘qigan mato bo‘lagi', 'Отрез ткани вашей работы', 'A strip of fabric you wove']
  },
  {
    id: 'suzani', emoji: '🪡', country: 'UZ', lat: 39.7738, lon: 64.4205, price: 20, seats: 8, level: 1, minAge: 8, closed: [5],
    job: ['Kashtachi', 'Вышивальщик сюзане', 'Suzani embroiderer'],
    city: ['Buxoro', 'Бухара', 'Bukhara'],
    about: [
      'Anor, bodom va quyosh naqshlarining ma’nosini bilib olasiz, so‘ng kichik so‘zana tikasiz.',
      'Вы узнаете значение узоров граната, миндаля и солнца и вышьете небольшое сюзане.',
      'Learn what the pomegranate, almond and sun motifs mean, then stitch a small suzani.'
    ],
    steps: [
      ['Naqsh tanlash va matoga chizish', 'Выбор узора и рисунок на ткани', 'Choosing a motif and drawing it on cloth'],
      ['Bosma va yo‘rma choklarini o‘rganish', 'Освоение швов босма и юрма', 'Learning the bosma and yurma stitches'],
      ['O‘z naqshingizni tikish', 'Вышивка своего узора', 'Stitching your own motif']
    ],
    take: ['O‘zingiz tikkan kashta', 'Вышивка вашей работы', 'Your own embroidery']
  },
  {
    id: 'wood', emoji: '🪵', country: 'UZ', lat: 41.3783, lon: 60.3639, price: 24, seats: 5, level: 2, minAge: 12, closed: [0],
    job: ['Yog‘och o‘ymakori', 'Резчик по дереву', 'Wood carver'],
    city: ['Xiva', 'Хива', 'Khiva'],
    about: [
      'Xiva ustunlari va eshiklarini bezagan naqshlarni iskana bilan yog‘ochga o‘yib ko‘rasiz.',
      'Вы вырежете стамеской узоры, которыми украшены колонны и двери Хивы.',
      'Carve the patterns that decorate Khiva’s columns and doors.'
    ],
    steps: [
      ['Asboblar bilan tanishish va xavfsizlik', 'Инструменты и техника безопасности', 'Tools and safety'],
      ['Naqshni yog‘ochga ko‘chirish va o‘yish', 'Перенос узора и резьба', 'Transferring the pattern and carving'],
      ['Silliqlash va moy surtish', 'Шлифовка и покрытие маслом', 'Sanding and oiling']
    ],
    take: ['O‘yma naqshli taxtacha', 'Резная дощечка', 'A carved wooden panel']
  },
  {
    id: 'knife', emoji: '🔪', country: 'UZ', lat: 40.9983, lon: 71.2394, price: 30, seats: 3, level: 3, minAge: 16, closed: [0, 1],
    job: ['Pichoqchi', 'Ножевой мастер', 'Knife maker'],
    city: ['Chust', 'Чуст', 'Chust'],
    about: [
      'Temirchilik o‘chog‘i yonida usta bilan po‘latga shakl berasiz va pichoq dastasini yig‘asiz.',
      'У горна вместе с мастером вы придадите форму стали и соберёте рукоять ножа.',
      'Shape steel by the forge alongside a master and assemble a knife handle.'
    ],
    steps: [
      ['O‘choq va asboblar, xavfsizlik qoidalari', 'Горн, инструменты и правила безопасности', 'The forge, tools and safety rules'],
      ['Usta bilan po‘latga shakl berish', 'Ковка стали вместе с мастером', 'Shaping steel with the master'],
      ['Dasta yig‘ish va charxlash', 'Сборка рукояти и заточка', 'Fitting the handle and sharpening']
    ],
    take: ['Dastasini o‘zingiz yig‘gan pichoq', 'Нож с собранной вами рукоятью', 'A knife with the handle you fitted']
  },
  {
    id: 'copper', emoji: '🔨', country: 'UZ', lat: 39.7758, lon: 64.4142, price: 22, seats: 5, level: 2, minAge: 12, closed: [5],
    job: ['Misgar-kandakor', 'Чеканщик по меди', 'Coppersmith'],
    city: ['Buxoro', 'Бухара', 'Bukhara'],
    about: [
      'Mis laganga qalam va bolg‘acha bilan kandakorlik naqshini urasiz.',
      'Вы нанесёте чеканный узор на медное блюдо с помощью резца и молоточка.',
      'Chase a traditional pattern into a copper plate with chisel and hammer.'
    ],
    steps: [
      ['Naqsh turlari va asboblar', 'Виды узоров и инструменты', 'Patterns and tools'],
      ['Mis bo‘lagida mashq qilish', 'Тренировка на медной пластине', 'Practising on a copper offcut'],
      ['O‘z laganchangizga naqsh urish', 'Чеканка собственного блюдца', 'Chasing your own small plate']
    ],
    take: ['Naqshli mis lagancha', 'Медное блюдце с чеканкой', 'A chased copper plate']
  },
  {
    id: 'felt', emoji: '🐑', country: 'KG', lat: 42.2161, lon: 75.7553, price: 22, seats: 8, level: 1, minAge: 7, closed: [0],
    job: ['Kigizchi', 'Мастер по войлоку', 'Felt maker'],
    city: ['Qo‘chqor', 'Кочкор', 'Kochkor'],
    about: [
      'Qo‘y junidan kigiz bosasiz va undan qirg‘iz shirdog‘i naqshini qirqib tikasiz.',
      'Вы сваляете войлок из овечьей шерсти и сошьёте узор киргизского шырдака.',
      'Roll felt from sheep’s wool, then cut and stitch a Kyrgyz shyrdak pattern.'
    ],
    steps: [
      ['Junni titish va bo‘yash', 'Расчёсывание и окраска шерсти', 'Carding and dyeing wool'],
      ['Issiq suv bilan kigiz bosish', 'Валяние с горячей водой', 'Rolling felt with hot water'],
      ['Shirdoq naqshini qirqish va tikish', 'Раскрой и шитьё узора шырдак', 'Cutting and stitching the shyrdak pattern']
    ],
    take: ['Kichik kigiz to‘shama', 'Небольшой войлочный коврик', 'A small felt mat']
  },
  {
    id: 'yurt', emoji: '🛖', country: 'KG', lat: 42.1430, lon: 77.0600, price: 35, seats: 6, level: 2, minAge: 12, closed: [0],
    job: ['O‘tov ustasi', 'Мастер юрт', 'Yurt builder'],
    city: ['Qizil-Tuu', 'Кызыл-Туу', 'Kyzyl-Tuu'],
    about: [
      'Issiqko‘l bo‘yida o‘tov keragasini yig‘asiz va jamoa bilan butun bir o‘tovni tiklaysiz.',
      'На берегу Иссык-Куля вы соберёте решётку кереге и всей командой поставите юрту.',
      'By Issyk-Kul, assemble the lattice walls and raise a whole yurt with the team.'
    ],
    steps: [
      ['Yog‘ochni bug‘da egish', 'Гибка дерева на пару', 'Steam-bending the wood'],
      ['Kerega va uvuqlarni bog‘lash', 'Сборка решётки и жердей', 'Lashing the lattice and roof poles'],
      ['O‘tovni jamoa bilan tiklash', 'Установка юрты командой', 'Raising the yurt together']
    ],
    take: ['Kichik tunduk esdaligi', 'Сувенирный мини-тюндюк', 'A miniature tunduk']
  },
  {
    id: 'jewelry', emoji: '💍', country: 'KZ', lat: 43.2389, lon: 76.8897, price: 38, seats: 4, level: 2, minAge: 14, closed: [0, 1],
    job: ['Zargar', 'Ювелир', 'Silversmith'],
    city: ['Almati', 'Алматы', 'Almaty'],
    about: [
      'Qozoq zargarlik an’analari asosida kumushdan oddiy uzuk yoki osma taqinchoq yasaysiz.',
      'Вы сделаете простое серебряное кольцо или подвеску в казахской традиции.',
      'Make a simple silver ring or pendant in the Kazakh tradition.'
    ],
    steps: [
      ['Qozoq naqshlari va eskiz chizish', 'Казахские орнаменты и эскиз', 'Kazakh ornament and sketching'],
      ['Kumushni kesish va shakl berish', 'Резка и формовка серебра', 'Cutting and shaping silver'],
      ['Kavsharlash va jilolash', 'Пайка и полировка', 'Soldering and polishing']
    ],
    take: ['O‘zingiz yasagan kumush taqinchoq', 'Серебряное украшение вашей работы', 'The silver piece you made']
  },
  {
    id: 'carpet', emoji: '🧶', country: 'TM', lat: 37.9601, lon: 58.3261, price: 26, seats: 5, level: 2, minAge: 10, closed: [0],
    job: ['Gilam to‘quvchi', 'Ковровщик', 'Carpet weaver'],
    city: ['Ashxobod', 'Ашхабад', 'Ashgabat'],
    about: [
      'Turkman gilamining gul naqshlarini o‘qishni va tugun bog‘lashni o‘rganasiz.',
      'Вы научитесь читать туркменские гёли и вязать ковровые узлы.',
      'Learn to read Turkmen gul motifs and tie carpet knots.'
    ],
    steps: [
      ['Naqshlar tili va ip tanlash', 'Язык узоров и выбор нитей', 'The language of motifs and choosing yarn'],
      ['Tugun bog‘lashni mashq qilish', 'Тренировка вязания узлов', 'Practising the knot'],
      ['Dastgohda kichik naqsh to‘qish', 'Небольшой узор на станке', 'Weaving a small motif on the loom']
    ],
    take: ['Kichik gilamcha namunasi', 'Образец мини-ковра', 'A small carpet sample']
  },
  {
    id: 'chakan', emoji: '🌺', country: 'TJ', lat: 37.9146, lon: 69.7845, price: 18, seats: 8, level: 1, minAge: 8, closed: [5],
    job: ['Chakan tikuvchi', 'Мастер чакана', 'Chakan embroiderer'],
    city: ['Ko‘lob', 'Куляб', 'Kulob'],
    about: [
      'Tojik ayollari ko‘ylagini bezaydigan yorqin chakan gullarini rangli iplar bilan tikasiz.',
      'Вы вышьете яркие цветы чакан, которыми украшают таджикские платья.',
      'Embroider the bright chakan flowers that decorate Tajik dresses.'
    ],
    steps: [
      ['Gullar ma’nosi va ip ranglarini tanlash', 'Значение цветов и подбор нитей', 'Flower meanings and choosing threads'],
      ['Asosiy choklarni o‘rganish', 'Освоение основных швов', 'Learning the basic stitches'],
      ['Ro‘molchaga chakan guli tikish', 'Вышивка цветка чакан на платке', 'Stitching a chakan flower on a kerchief']
    ],
    take: ['Chakan gulli ro‘molcha', 'Платочек с цветком чакан', 'A kerchief with your chakan flower']
  }
];

const BY_ID = new Map(CRAFTS.map((c) => [c.id, c]));

// Kunlar O'rta Osiyo vaqti (UTC+5) bo'yicha hisoblanadi, server qayerda turganidan qat'i nazar.
const dayString = (offset = 0) => new Date(Date.now() + 5 * 3600_000 + offset * 86400_000).toISOString().slice(0, 10);

const takenSeats = (id, date) => db.prepare(
  "SELECT COALESCE(SUM(people), 0) AS n FROM craft_bookings WHERE craft = ? AND date = ? AND status = 'booked'"
).get(id, date).n;

/** Ertadan boshlab ustaxona ochiq bo'lgan kunlar va bo'sh joylar. */
function openDays(craft) {
  const days = [];
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const date = dayString(i);
    if (craft.closed.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) continue;
    days.push({ date, left: Math.max(0, craft.seats - takenSeats(craft.id, date)) });
  }
  return days;
}

export function registerCrafts(app) {
  app.get('/api/crafts', (req, res) => res.json({ crafts: CRAFTS }));

  app.get('/api/crafts/bookings', requireUser, (req, res) => {
    const today = dayString();
    const bookings = db.prepare(
      "SELECT id, craft, date, people, note FROM craft_bookings WHERE user_id = ? AND status = 'booked' ORDER BY date"
    ).all(req.user.id).map((b) => ({ ...b, past: b.date <= today }));
    res.json({ bookings });
  });

  app.get('/api/crafts/:id', (req, res) => {
    const craft = BY_ID.get(req.params.id);
    if (!craft) return res.status(404).json({ error: 'Kasb topilmadi', code: 'CRAFT_NOT_FOUND' });
    const user = currentUser(req);
    const mine = user
      ? db.prepare("SELECT date FROM craft_bookings WHERE user_id = ? AND status = 'booked'").all(user.id).map((b) => b.date)
      : [];
    res.json({ craft, days: openDays(craft), busy: mine });
  });

  app.post('/api/crafts/:id/bookings', requireUser, (req, res) => {
    const craft = BY_ID.get(req.params.id);
    if (!craft) return res.status(404).json({ error: 'Kasb topilmadi', code: 'CRAFT_NOT_FOUND' });

    const date = String(req.body?.date ?? '');
    const people = Number(req.body?.people ?? 1);
    const note = String(req.body?.note ?? '').trim().slice(0, 300);

    const day = openDays(craft).find((d) => d.date === date);
    if (!day) return res.status(400).json({ error: 'Bu kunga yozilib bo‘lmaydi', code: 'CRAFT_BAD_DATE' });
    if (!Number.isInteger(people) || people < 1 || people > craft.seats) {
      return res.status(400).json({ error: 'Odamlar soni noto‘g‘ri', code: 'CRAFT_BAD_PEOPLE' });
    }
    // Mashg'ulot to'liq kun davom etadi, shuning uchun bir kunga bitta kasb.
    if (db.prepare("SELECT 1 FROM craft_bookings WHERE user_id = ? AND date = ? AND status = 'booked'").get(req.user.id, date)) {
      return res.status(409).json({ error: 'Siz bu kunga allaqachon yozilgansiz', code: 'CRAFT_DAY_BUSY' });
    }
    if (people > day.left) return res.status(409).json({ error: 'Bu kunda bo‘sh joy yetarli emas', code: 'CRAFT_FULL' });

    const result = db.prepare('INSERT INTO craft_bookings (user_id, craft, date, people, note) VALUES (?,?,?,?,?)')
      .run(req.user.id, craft.id, date, people, note || null);
    res.status(201).json({ booking: { id: Number(result.lastInsertRowid), craft: craft.id, date, people, note } });
  });

  app.delete('/api/crafts/bookings/:id', requireUser, (req, res) => {
    const result = db.prepare(
      "UPDATE craft_bookings SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'booked' AND date > ?"
    ).run(Number(req.params.id) || 0, req.user.id, dayString());
    if (!result.changes) return res.status(404).json({ error: 'Yozilish topilmadi', code: 'CRAFT_BOOKING_NOT_FOUND' });
    res.json({ ok: true });
  });
}
