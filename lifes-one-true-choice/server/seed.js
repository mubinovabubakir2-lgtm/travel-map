// =========================================================
//  Life’s One True Choice v2 — O'rta Osiyo nashri: boshlang'ich ma'lumotlar
//  O'zbekiston · Qozog'iston · Qirg'iziston · Tojikiston · Turkmaniston
// =========================================================
import { db, getMeta, setMeta } from './db.js';
import { hashPassword } from './auth.js';

export const SEED_VERSION = '2-central-asia';

// [code, name_uz, name_en, name_ru, capital_uz, capital_en, capital_ru, currency, language,
//  population, timezone, flag, lat, lon, desc_uz, desc_en, desc_ru]
const COUNTRIES = [
  ['UZ', "O'zbekiston", 'Uzbekistan', 'Узбекистан', 'Toshkent', 'Tashkent', 'Ташкент', 'UZS', "o'zbek", 37500000, 'Asia/Tashkent', '🇺🇿', 41.2995, 69.2401,
    "Buyuk ipak yo'lining yuragi: Samarqand, Buxoro va Xivaning moviy gumbazlari, mehmondo'st xalq va mashhur palov yurti.",
    'The heart of the Silk Road: the blue domes of Samarkand, Bukhara and Khiva, warm hospitality and famous plov.',
    'Сердце Великого шёлкового пути: голубые купола Самарканда, Бухары и Хивы, гостеприимство и знаменитый плов.'],
  ['KZ', "Qozog'iston", 'Kazakhstan', 'Казахстан', 'Astana', 'Astana', 'Астана', 'KZT', 'qozoq', 20000000, 'Asia/Almaty', '🇰🇿', 51.1694, 71.4491,
    "Cheksiz dashtlar, qorli Tyanshan cho'qqilari, zumrad ko'llar va zamonaviy Astana — dunyodagi eng katta quruqlikdagi davlat.",
    'Endless steppe, snowy Tian Shan peaks, emerald lakes and futuristic Astana — the largest landlocked country on Earth.',
    'Бескрайняя степь, снежные вершины Тянь-Шаня, изумрудные озёра и футуристичная Астана.'],
  ['KG', "Qirg'iziston", 'Kyrgyzstan', 'Кыргызстан', 'Bishkek', 'Bishkek', 'Бишкек', 'KGS', "qirg'iz", 7100000, 'Asia/Bishkek', '🇰🇬', 42.8746, 74.5698,
    "Hududining 90% dan ortig'i tog'lar: Issiqko'l, ko'chmanchi o'tovlar, ot sporti va toza tabiat mamlakati.",
    'Over 90% mountains: Issyk-Kul, nomad yurts, horse games and pristine nature.',
    'Более 90% территории — горы: Иссык-Куль, юрты кочевников и нетронутая природа.'],
  ['TJ', 'Tojikiston', 'Tajikistan', 'Таджикистан', 'Dushanbe', 'Dushanbe', 'Душанбе', 'TJS', 'tojik', 10300000, 'Asia/Dushanbe', '🇹🇯', 38.5598, 68.787,
    "\"Dunyo tomi\" Pomir, firuza ko'llar, Pomir trakti va qadimiy So'g'd shaharlari mamlakati.",
    'Home of the Pamirs — the "Roof of the World" — turquoise lakes, the Pamir Highway and ancient Sogdian towns.',
    'Памир — «Крыша мира», бирюзовые озёра, Памирский тракт и древние согдийские города.'],
  ['TM', 'Turkmaniston', 'Turkmenistan', 'Туркменистан', 'Ashxobod', 'Ashgabat', 'Ашхабад', 'TMT', 'turkman', 7000000, 'Asia/Ashgabat', '🇹🇲', 37.9601, 58.3261,
    "Qoraqum cho'li, \"Do'zax darvozasi\" gaz krateri, qadimiy Marv va oq marmar Ashxobod.",
    'The Karakum desert, the "Gates of Hell" gas crater, ancient Merv and white-marble Ashgabat.',
    'Пустыня Каракумы, газовый кратер «Врата ада», древний Мерв и беломраморный Ашхабад.']
];

// [code, name_uz, name_en, name_ru, type, city, lat, lon, rating, reviews, open24, free, fee, address, hours,
//  best_time, featured, hue, desc_uz, desc_en, desc_ru, wiki_title, seasons]
const PLACES = [
  // ---------------- O'zbekiston ----------------
  ['UZ', 'Registon', 'Registan', 'Регистан', 'ancient', 'Samarqand', 39.6547, 66.9758, 4.9, 1280, 0, 0, '65 000 so‘m', 'Registon ko‘chasi, Samarqand', '08:00 – 22:00', 'Aprel – may, sentabr – oktabr', 1, 200,
    "Ulug'bek, Sherdor va Tillakori madrasalaridan iborat ansambl — Sharq me'morchiligining eng mashhur namunasi. Kechqurun yorug'lik shousi bo'ladi.",
    'The ensemble of the Ulugh Beg, Sher-Dor and Tilya-Kori madrasahs — the most famous example of Islamic architecture in Central Asia.',
    'Ансамбль медресе Улугбека, Шердор и Тилля-Кари — самый известный памятник исламской архитектуры Средней Азии.',
    'Registan', 'spring,autumn'],
  ['UZ', 'Shohi Zinda', 'Shah-i-Zinda', 'Шахи-Зинда', 'religious', 'Samarqand', 39.6630, 66.9876, 4.9, 940, 0, 0, '40 000 so‘m', 'Shohizinda ko‘chasi, Samarqand', '07:00 – 19:00', 'Ertalab, bahor', 1, 205,
    "XI–XV asrlarga oid maqbaralar ko'chasi. Moviy koshinlar har xil ohangda tovlanadi — fotograflar uchun jannat.",
    'A street of mausoleums from the 11th–15th centuries, covered in shimmering turquoise tilework.',
    'Улица мавзолеев XI–XV веков, покрытых мерцающей бирюзовой майоликой.',
    'Shah-i-Zinda', 'spring,autumn'],
  ['UZ', "Go'ri Amir", 'Gur-e-Amir', 'Гур-Эмир', 'ancient', 'Samarqand', 39.6484, 66.9691, 4.8, 860, 0, 0, '40 000 so‘m', 'Bo‘stonsaroy ko‘chasi, Samarqand', '08:00 – 19:00', 'Kechqurun', 1, 215,
    "Amir Temur va temuriylar sulolasi maqbarasi. Qovurg'ali moviy gumbazi Toj Mahal me'morlariga ilhom bergan.",
    'The mausoleum of Amir Timur and the Timurid dynasty; its ribbed blue dome inspired Mughal architecture.',
    'Мавзолей Амира Тимура и Тимуридов; его ребристый купол вдохновил архитекторов Великих Моголов.',
    'Gur-e-Amir', 'spring,autumn,winter'],
  ['UZ', 'Bibixonim masjidi', 'Bibi-Khanym Mosque', 'Мечеть Биби-Ханым', 'religious', 'Samarqand', 39.6608, 66.9795, 4.7, 610, 0, 0, '40 000 so‘m', 'Islom Karimov ko‘chasi, Samarqand', '08:00 – 19:00', 'Bahor', 0, 210,
    "Amir Temur Hindiston yurishidan keyin qurdirgan, o'z davrida dunyodagi eng katta masjidlardan biri.",
    "Built by Timur after his Indian campaign — once one of the largest mosques in the world.",
    'Построена Тимуром после индийского похода — одна из крупнейших мечетей своего времени.',
    'Bibi-Khanym Mosque', 'spring,autumn'],
  ['UZ', "Ulug'bek rasadxonasi", 'Ulugh Beg Observatory', 'Обсерватория Улугбека', 'museum', 'Samarqand', 39.6748, 67.0058, 4.6, 420, 0, 0, '30 000 so‘m', 'Toshkent yo‘li, Samarqand', '09:00 – 18:00', 'Butun yil', 0, 190,
    "XV asrda Mirzo Ulug'bek qurgan rasadxona. Ulkan sekstant qoldiqlari va astronomiya muzeyi.",
    'A 15th-century observatory built by the astronomer-king Ulugh Beg, with the remains of a giant sextant.',
    'Обсерватория XV века, построенная Улугбеком, с остатками гигантского секстанта.',
    'Ulugh Beg Observatory', 'spring,summer,autumn,winter'],
  ['UZ', "Buxoro Ark qal'asi", 'Ark of Bukhara', 'Крепость Арк', 'ancient', 'Buxoro', 39.7779, 64.4107, 4.7, 880, 0, 0, '40 000 so‘m', 'Registon maydoni, Buxoro', '09:00 – 18:00', 'Aprel – iyun', 1, 32,
    "Ikki ming yildan ortiq tarixga ega qal'a — Buxoro amirlarining qarorgohi. Ichida muzeylar joylashgan.",
    'A fortress with over 2,000 years of history, residence of the Emirs of Bukhara, now a museum complex.',
    'Крепость с более чем 2000-летней историей, резиденция бухарских эмиров.',
    'Ark of Bukhara', 'spring,autumn'],
  ['UZ', 'Poi Kalon', 'Po-i-Kalyan', 'Пои-Калян', 'religious', 'Buxoro', 39.7758, 64.4142, 4.9, 990, 1, 1, 'Maydon bepul', 'Xo‘ja Nurobod ko‘chasi, Buxoro', '24/7 (maydon)', 'Quyosh botishida', 1, 30,
    "47 metrlik Minorai Kalon, Masjidi Kalon va Mir Arab madrasasi. Chingizxon ham buzmagan minora.",
    'The 47 m Kalyan Minaret, Kalyan Mosque and Mir-i-Arab Madrasah — a minaret even Genghis Khan spared.',
    'Минарет Калян высотой 47 м, мечеть Калян и медресе Мири-Араб.',
    'Po-i-Kalyan', 'spring,autumn,winter'],
  ['UZ', 'Labi Hovuz', 'Lab-i Hauz', 'Ляби-Хауз', 'city', 'Buxoro', 39.7738, 64.4205, 4.7, 760, 1, 1, 'Bepul', 'Labi Hovuz, Buxoro', '24/7', 'Kechqurun', 0, 40,
    "Qadimiy hovuz atrofidagi ansambl: tut daraxtlari soyasida choyxonalar va Nasriddin Afandi haykali.",
    'An ensemble around an old pool: teahouses under mulberry trees and the statue of Nasreddin Hodja.',
    'Ансамбль вокруг старинного хауза: чайханы под шелковицами и памятник Ходже Насреддину.',
    'Lab-i Hauz', 'spring,summer,autumn'],
  ['UZ', "Ichan Qal'a", 'Itchan Kala', 'Ичан-Кала', 'city', 'Xiva', 41.3783, 60.3639, 4.9, 940, 0, 0, '150 000 so‘m (kompleks)', 'Ichan Qal’a, Xiva', '08:00 – 20:00', 'Bahor va kuz', 1, 35,
    "Devorlar ichidagi butun bir shahar-muzey: Kalta Minor, Islom Xo'ja minorasi va 50 dan ortiq yodgorlik.",
    'An entire museum city within mud-brick walls: Kalta Minor, Islam Khodja minaret and 50+ monuments.',
    'Город-музей внутри глинобитных стен: Кальта-Минор, минарет Ислам-Ходжа и более 50 памятников.',
    'Itchan Kala', 'spring,autumn'],
  ['UZ', 'Hazrati Imom majmuasi', 'Hazrati Imam Complex', 'Комплекс Хазрати Имам', 'religious', 'Toshkent', 41.3384, 69.2400, 4.8, 720, 0, 1, 'Bepul', 'Qorasaroy ko‘chasi, Toshkent', '09:00 – 18:00', 'Butun yil', 1, 195,
    "Toshkentning ma'naviy markazi. Bu yerda VII asrga oid Usmon Mus'hafi — dunyodagi eng qadimiy Qur'onlardan biri saqlanadi.",
    "Tashkent's spiritual centre, home to the 7th-century Uthman Quran, one of the oldest in the world.",
    'Духовный центр Ташкента, где хранится Коран Усмана VII века.',
    'Hazrati Imam Complex', 'spring,summer,autumn,winter'],
  ['UZ', 'Chorsu bozori', 'Chorsu Bazaar', 'Базар Чорсу', 'shop', 'Toshkent', 41.3268, 69.2366, 4.6, 1100, 0, 1, 'Bepul', 'Chorsu, Toshkent', '05:00 – 19:00', 'Ertalab', 0, 25,
    "Moviy gumbaz ostidagi ulkan sharq bozori: ziravorlar, quruq mevalar, non va milliy hunarmandchilik.",
    'A huge oriental bazaar under a blue dome: spices, dried fruit, fresh bread and handicrafts.',
    'Огромный восточный базар под голубым куполом: специи, сухофрукты, лепёшки и ремёсла.',
    'Chorsu Bazaar', 'spring,summer,autumn,winter'],
  ['UZ', 'Amir Temur xiyoboni', 'Amir Timur Square', 'Сквер Амира Темура', 'landmark', 'Toshkent', 41.3111, 69.2797, 4.6, 830, 1, 1, 'Bepul', 'Amir Temur xiyoboni, Toshkent', '24/7', 'Kechqurun', 0, 160,
    "Poytaxt markazidagi bog' va Amir Temur haykali. Yonida Temuriylar tarixi davlat muzeyi.",
    'The central park of the capital with the equestrian statue of Amir Timur and the Timurid History Museum.',
    'Центральный сквер столицы с конным памятником Амиру Темуру и музеем истории Тимуридов.',
    'Amir Timur Square', 'spring,summer,autumn,winter'],
  ['UZ', "Chimyon tog'lari", 'Chimgan Mountains', 'Горы Чимган', 'nature', 'Chimyon', 41.5480, 70.0200, 4.7, 650, 1, 1, 'Kanatka 150 000 so‘m', 'Bo‘stonliq tumani, Toshkent viloyati', '24/7', 'Qishda chang‘i, yozda trekking', 1, 140,
    "Toshkentdan 80 km: qishda chang'i kurorti, yozda piyoda sayr va Katta Chimyon cho'qqisi (3309 m).",
    '80 km from Tashkent: a ski resort in winter, hiking in summer, crowned by Greater Chimgan (3,309 m).',
    '80 км от Ташкента: горнолыжный курорт зимой и треккинг летом.',
    'Chimgan', 'winter,summer'],
  ['UZ', 'Chorvoq suv ombori', 'Lake Charvak', 'Чарвакское водохранилище', 'beach', 'Chorvoq', 41.6200, 70.0300, 4.6, 540, 1, 1, 'Bepul', 'Bo‘stonliq tumani, Toshkent viloyati', '24/7', 'Iyun – sentabr', 0, 190,
    "Tog'lar orasidagi firuza suv ombori: yozgi dam olish maskanlari, katamaran va plyajlar.",
    'A turquoise reservoir among mountains with summer resorts, beaches and water sports.',
    'Бирюзовое водохранилище среди гор: летние базы отдыха, пляжи и катамараны.',
    'Lake Charvak', 'summer'],
  ['UZ', "Mo'ynoq kemalar qabristoni", 'Moynaq Ship Cemetery', 'Кладбище кораблей Муйнак', 'landmark', "Mo'ynoq", 43.7686, 59.0217, 4.4, 310, 1, 1, 'Bepul', 'Mo‘ynoq, Qoraqalpog‘iston', '24/7', 'Aprel – may', 0, 45,
    "Orol dengizi chekingach qumda qolgan kemalar — ekologik fojianing ta'sirli guvohi va Stihia festivali maskani.",
    'Rusting ships stranded in the sand after the Aral Sea retreated — a moving reminder of an ecological disaster.',
    'Ржавые корабли в песках отступившего Аральского моря.',
    'Moynaq', 'spring,autumn'],
  ['UZ', 'Oqsaroy', 'Ak-Saray Palace', 'Дворец Ак-Сарай', 'ancient', 'Shahrisabz', 39.0614, 66.8302, 4.6, 380, 0, 1, 'Bepul', 'Shahrisabz markazi', '08:00 – 19:00', 'Bahor', 0, 205,
    "Amir Temurning ona shahrida qurilgan ulug'vor yozgi saroy qoldiqlari. Peshtoq balandligi 38 metr.",
    "The ruins of Timur's grand summer palace in his home town; the surviving portal is 38 m tall.",
    'Руины летнего дворца Тимура в его родном городе; портал высотой 38 м.',
    'Ak-Saray Palace', 'spring,autumn'],
  ['UZ', "Aydarko'l", 'Aydar Lake', 'Озеро Айдаркуль', 'nature', 'Nurota', 40.8800, 66.8700, 4.5, 290, 1, 1, 'Bepul', 'Nurota tumani, Navoiy viloyati', '24/7', 'Aprel – may', 0, 185,
    "Qizilqum cho'li o'rtasidagi ko'l: o'tovlarda tunash, tuya safari va yulduzli osmon.",
    'A lake in the middle of the Kyzylkum desert: yurt camps, camel safaris and starry skies.',
    'Озеро посреди пустыни Кызылкум: юрточные лагеря, верблюжьи сафари и звёздное небо.',
    'Aydar Lake', 'spring,autumn'],
  ['UZ', "Xudoyorxon o'rdasi", 'Palace of Khudayar Khan', 'Дворец Худояр-хана', 'ancient', "Qo'qon", 40.5286, 70.9425, 4.6, 340, 0, 0, '30 000 so‘m', 'Istiqlol ko‘chasi, Qo‘qon', '09:00 – 18:00', 'Bahor', 0, 170,
    "Qo'qon xonligining so'nggi xoni saroyi: rang-barang koshinlar va 7 ta hovli.",
    "The palace of the last Khan of Kokand, with colourful tilework and seven courtyards.",
    'Дворец последнего кокандского хана с яркими изразцами и семью дворами.',
    'Palace of Khudáyár Khán', 'spring,autumn'],

  // ---------------- Qozog'iston ----------------
  ['KZ', 'Charin kanyoni', 'Charyn Canyon', 'Чарынский каньон', 'nature', 'Almati viloyati', 43.3533, 79.0800, 4.8, 870, 1, 0, '1 500 ₸', 'Charin milliy bog‘i', '24/7', 'Aprel – may, sentabr', 1, 20,
    "\"Qasrlar vodiysi\" — 12 million yillik qizil qoyalar. Ko'pincha Amerikadagi Katta kanyonning kichik ukasi deyiladi.",
    "The 'Valley of Castles' — 12-million-year-old red rock formations, often called the little brother of the Grand Canyon.",
    '«Долина замков» — красные скалы возрастом 12 миллионов лет.',
    'Charyn Canyon', 'spring,autumn'],
  ['KZ', "Katta Almati ko'li", 'Big Almaty Lake', 'Большое Алматинское озеро', 'nature', 'Almati', 43.0506, 76.9850, 4.8, 920, 1, 1, 'Bepul', 'Ile-Alatau milliy bog‘i', '24/7', 'Iyun – sentabr', 1, 180,
    "2511 m balandlikdagi firuza ko'l, atrofi qorli cho'qqilar bilan o'ralgan. Almatidan bir soatlik yo'l.",
    'A turquoise lake at 2,511 m surrounded by snowy peaks, one hour from Almaty.',
    'Бирюзовое озеро на высоте 2511 м в окружении снежных вершин.',
    'Big Almaty Lake', 'summer,autumn'],
  ['KZ', 'Medeu', 'Medeu', 'Медеу', 'landmark', 'Almati', 43.1575, 77.0592, 4.7, 760, 0, 0, '3 000 ₸', 'Gornaya ko‘chasi, Almati', '10:00 – 22:00', 'Dekabr – fevral', 1, 210,
    "Dunyodagi eng baland tog'li muz maydonlaridan biri (1691 m). Yaqinida Shimbuloq chang'i kurorti.",
    "One of the world's highest outdoor skating rinks (1,691 m), next to the Shymbulak ski resort.",
    'Один из самых высокогорных катков мира (1691 м) рядом с курортом Шымбулак.',
    'Medeu', 'winter'],
  ['KZ', 'Ko‘ktepa', 'Kok Tobe', 'Кок-Тобе', 'landmark', 'Almati', 43.2331, 76.9756, 4.6, 680, 0, 0, 'Kanatka 4 000 ₸', 'Ko‘ktepa, Almati', '11:00 – 23:00', 'Kechqurun', 0, 165,
    "Kanat yo'li orqali chiqiladigan tepalik: Almati panoramasi, teleminora va Bitlz haykali.",
    'A hill reached by cable car with panoramic views of Almaty and the TV tower.',
    'Гора с канатной дорогой и панорамой Алматы.',
    'Köktöbe (hill)', 'spring,summer,autumn,winter'],
  ['KZ', 'Boyterak', 'Bayterek Tower', 'Байтерек', 'landmark', 'Astana', 51.1283, 71.4305, 4.7, 820, 0, 0, '2 000 ₸', 'Nurjo‘l bulvari, Astana', '10:00 – 21:00', 'Kechqurun', 1, 45,
    "97 metrlik minora — \"hayot daraxti\" va oltin tuxum afsonasi ramzi. Tepasidan Astana panoramasi.",
    "A 97 m tower symbolising the tree of life and the golden egg of the mythical Samruk bird.",
    '97-метровая башня — символ древа жизни и золотого яйца птицы Самрук.',
    'Baiterek (monument)', 'spring,summer,autumn,winter'],
  ['KZ', "Xo'ja Ahmad Yassaviy maqbarasi", 'Mausoleum of Khoja Ahmed Yasawi', 'Мавзолей Ходжи Ахмеда Ясави', 'religious', 'Turkiston', 43.2928, 68.2731, 4.9, 640, 0, 0, '1 000 ₸', 'Turkiston shahri', '09:00 – 19:00', 'Bahor va kuz', 1, 200,
    "Amir Temur buyrug'i bilan qurilgan YuNESKO yodgorligi — temuriylar me'morchiligining durdonasi.",
    'A UNESCO site commissioned by Timur — a masterpiece of Timurid architecture.',
    'Памятник ЮНЕСКО, построенный по приказу Тимура.',
    'Mausoleum of Khoja Ahmed Yasawi', 'spring,autumn'],
  ['KZ', "Ko'lsoy ko'llari", 'Kolsay Lakes', 'Кольсайские озёра', 'nature', 'Saty', 42.9900, 78.3300, 4.8, 510, 1, 0, '1 500 ₸', 'Ko‘lsoy milliy bog‘i', '24/7', 'Iyun – sentabr', 0, 175,
    "Archazorlar bilan o'ralgan uchta tog' ko'li — \"Tyanshan marvaridi\". Yaqinida suv ostidagi o'rmonli Qayindi ko'li.",
    'Three mountain lakes framed by spruce forest — the "pearl of the Tian Shan", near sunken-forest Lake Kaindy.',
    'Три горных озера среди ельников — «жемчужина Тянь-Шаня».',
    'Kolsay Lakes National Park', 'summer,autumn'],
  ['KZ', 'Burabay', 'Burabay', 'Боровое', 'nature', 'Burabay', 53.0833, 70.3000, 4.6, 450, 1, 0, '1 000 ₸', 'Burabay milliy bog‘i, Aqmola viloyati', '24/7', 'Iyun – avgust', 0, 150,
    "\"Qozog'iston Shveytsariyasi\": qarag'ayzorlar, granit qoyalar va tiniq ko'llar.",
    'The "Kazakh Switzerland": pine forests, granite cliffs and clear lakes.',
    '«Казахстанская Швейцария»: сосновые боры, гранитные скалы и чистые озёра.',
    'Burabay', 'summer'],
  ['KZ', 'Xon Shatir', 'Khan Shatyr', 'Хан Шатыр', 'shop', 'Astana', 51.1325, 71.4036, 4.5, 700, 0, 1, 'Bepul', 'Turon prospekti 37, Astana', '10:00 – 22:00', 'Qishda', 0, 35,
    "Norman Foster loyihasidagi ulkan shaffof chodir: savdo markazi, ichki plyaj va istirohat bog'i.",
    'A giant transparent tent designed by Norman Foster with shops and an indoor beach.',
    'Гигантский прозрачный шатёр Нормана Фостера с магазинами и пляжем.',
    'Khan Shatyr Entertainment Center', 'winter,autumn'],
  ['KZ', 'Oltin-Emel milliy bog‘i', 'Altyn-Emel National Park', 'Алтын-Эмель', 'nature', 'Almati viloyati', 43.8500, 78.7000, 4.7, 330, 1, 0, '1 500 ₸', 'Oltin-Emel, Almati viloyati', '24/7', 'Bahor va kuz', 0, 30,
    "\"Qo'shiq aytuvchi\" qum barxani, rang-barang Oqtov tog'lari va jayronlar.",
    'The Singing Dune, the painted Aktau mountains and herds of gazelles.',
    'Поющий бархан, цветные горы Актау и стада джейранов.',
    'Altyn-Emel National Park', 'spring,autumn'],

  // ---------------- Qirg'iziston ----------------
  ['KG', "Issiqko'l", 'Issyk-Kul', 'Иссык-Куль', 'beach', "Cho'lpon-Ota", 42.6490, 77.0830, 4.9, 1300, 1, 1, 'Bepul', 'Cho‘lpon-Ota, Issiqko‘l viloyati', '24/7', 'Iyul – avgust', 1, 195,
    "Dunyodagi eng katta tog' ko'llaridan biri, qishda ham muzlamaydi. Qorli cho'qqilar fonida plyajlar.",
    'One of the largest mountain lakes in the world that never freezes, with beaches under snowy peaks.',
    'Одно из крупнейших горных озёр мира, которое никогда не замерзает.',
    'Issyk-Kul', 'summer'],
  ['KG', "Ala-Archa milliy bog'i", 'Ala-Archa National Park', 'Нацпарк Ала-Арча', 'nature', 'Bishkek', 42.5647, 74.4825, 4.8, 720, 1, 0, '300 som', 'Ala-Archa darasi, Chuy viloyati', '24/7', 'Iyun – sentabr', 1, 150,
    "Bishkekdan 40 km: muzliklar, archazor va Ak-Sai sharsharasi tomon trekking yo'llari.",
    '40 km from Bishkek: glaciers, juniper forest and hiking trails to Ak-Sai waterfall.',
    '40 км от Бишкека: ледники, арчовые леса и тропы к водопаду Ак-Сай.',
    'Ala-Archa Nature Park', 'summer,autumn'],
  ['KG', 'Burana minorasi', 'Burana Tower', 'Башня Бурана', 'ancient', 'Tokmoq', 42.7466, 75.2500, 4.5, 410, 0, 0, '200 som', 'Tokmoq yaqinida, Chuy viloyati', '09:00 – 18:00', 'Bahor', 0, 30,
    "Qoraxoniylar poytaxti Balasog'undan qolgan XI asr minorasi va tosh bolbollar maydoni.",
    'An 11th-century minaret, the last remnant of the Karakhanid capital Balasagun, with ancient stone statues.',
    'Минарет XI века — остаток столицы Караханидов Баласагуна.',
    'Burana Tower', 'spring,autumn'],
  ['KG', "So'nko'l", 'Song-Kol', 'Сон-Куль', 'nature', 'Norin viloyati', 41.8333, 75.1333, 4.9, 380, 1, 1, 'Bepul', 'Norin viloyati', '24/7', 'Iyun – avgust', 1, 185,
    "3016 m balandlikdagi alp ko'li: ko'chmanchi o'tovlarda tunash, qimiz va ot safari.",
    'An alpine lake at 3,016 m: stay in nomad yurts, drink kumis and ride horses.',
    'Высокогорное озеро на 3016 м: юрты кочевников, кумыс и конные прогулки.',
    'Song-Köl', 'summer'],
  ['KG', "Sulaymon tog'i", 'Sulayman Mountain', 'Сулайман-Тоо', 'religious', "O'sh", 40.5297, 72.7853, 4.7, 450, 1, 0, '150 som', 'O‘sh shahri markazi', '24/7', 'Bahor va kuz', 0, 35,
    "Ming yillar davomida muqaddas sanalgan tog' — YuNESKO merosi. Bobur hujrasi va g'or muzeyi.",
    'A sacred mountain for millennia and a UNESCO site, with Babur’s house and a cave museum.',
    'Священная гора и объект ЮНЕСКО с домиком Бабура и пещерным музеем.',
    'Sulayman Mountain', 'spring,autumn'],
  ['KG', "Jeti-O'g'uz qoyalari", 'Jeti-Oguz Rocks', 'Скалы Джеты-Огуз', 'nature', 'Qoraqo‘l', 42.3383, 78.2347, 4.7, 360, 1, 1, 'Bepul', 'Jeti-O‘g‘uz darasi', '24/7', 'Iyun – sentabr', 0, 15,
    "\"Yetti buqa\" va \"Singan yurak\" qizil qoyalari, gulzor vodiylar va issiq buloqlar.",
    'The red "Seven Bulls" and "Broken Heart" rocks, flowery valleys and hot springs.',
    'Красные скалы «Семь быков» и «Разбитое сердце», долины и горячие источники.',
    'Jeti-Ögüz Rocks', 'summer,autumn'],
  ['KG', 'Tosh Rabot', 'Tash Rabat', 'Таш-Рабат', 'ancient', 'Norin viloyati', 40.8231, 75.2886, 4.6, 220, 0, 0, '300 som', 'At-Bashi tumani, Norin', '09:00 – 18:00', 'Iyun – sentabr', 0, 40,
    "3500 m balandlikdagi XV asr tosh karvonsaroyi — Ipak yo'lining eng yaxshi saqlangan bekatlaridan biri.",
    'A 15th-century stone caravanserai at 3,500 m — one of the best-preserved Silk Road stops.',
    'Каменный караван-сарай XV века на высоте 3500 м.',
    'Tash Rabat', 'summer'],
  ['KG', 'Ala-Too maydoni', 'Ala-Too Square', 'Площадь Ала-Тоо', 'landmark', 'Bishkek', 42.8766, 74.6036, 4.4, 520, 1, 1, 'Bepul', 'Chuy prospekti, Bishkek', '24/7', 'Kechqurun', 0, 205,
    "Bishkekning bosh maydoni: Manas haykali, faxriy qorovul almashinuvi va Tarix muzeyi.",
    'The main square of Bishkek with the Manas monument, changing of the guard and the History Museum.',
    'Главная площадь Бишкека с памятником Манасу и сменой караула.',
    'Ala-Too Square', 'spring,summer,autumn,winter'],
  ['KG', 'Dungan masjidi', 'Dungan Mosque', 'Дунганская мечеть', 'religious', 'Qoraqo‘l', 42.4895, 78.3953, 4.5, 260, 0, 0, '100 som', 'Qoraqo‘l shahri', '09:00 – 18:00', 'Butun yil', 0, 10,
    "Bitta ham mix ishlatilmasdan qurilgan, xitoy pagodasi uslubidagi yog'och masjid (1910).",
    'A wooden mosque in Chinese pagoda style, built in 1910 without a single nail.',
    'Деревянная мечеть в стиле китайской пагоды, построенная без единого гвоздя.',
    'Karakol', 'spring,summer,autumn,winter'],

  // ---------------- Tojikiston ----------------
  ['TJ', "Iskandarko'l", 'Iskanderkul', 'Искандеркуль', 'nature', 'Fon tog‘lari', 39.0800, 68.3700, 4.9, 480, 1, 1, 'Bepul', 'Ayni tumani, Sug‘d viloyati', '24/7', 'Iyun – sentabr', 1, 190,
    "Iskandar Zulqarnayn nomi bilan bog'liq firuza ko'l (2195 m) va 38 metrlik Fon-Daryo sharsharasi.",
    'A turquoise lake at 2,195 m linked to Alexander the Great, with a 38 m waterfall nearby.',
    'Бирюзовое озеро на 2195 м, связанное с Александром Македонским.',
    'Iskanderkul', 'summer,autumn'],
  ['TJ', "Hisor qal'asi", 'Hisor Fortress', 'Гиссарская крепость', 'ancient', 'Hisor', 38.5240, 68.5510, 4.5, 330, 0, 0, '20 somoni', 'Hisor shahri', '08:00 – 18:00', 'Bahor', 0, 35,
    "Dushanbe yaqinidagi qadimiy qal'a darvozasi, madrasalar va karvonsaroy.",
    'An ancient fortress gate near Dushanbe with madrasahs and a caravanserai.',
    'Ворота древней крепости у Душанбе, медресе и караван-сарай.',
    'Hisor, Tajikistan', 'spring,autumn'],
  ['TJ', 'Pomir trakti', 'Pamir Highway', 'Памирский тракт', 'nature', 'Xorug‘', 37.4897, 71.5531, 4.9, 410, 1, 1, 'GBAO ruxsatnomasi kerak', 'M41, Tog‘li Badaxshon', '24/7', 'Iyul – sentabr', 1, 200,
    "Dunyodagi eng baland avtomobil yo'llaridan biri (4655 m): Panj daryosi bo'ylab Afg'oniston chegarasida.",
    "One of the world's highest roads (4,655 m), running along the Panj River and the Afghan border.",
    'Одна из самых высокогорных дорог мира (4655 м) вдоль реки Пяндж.',
    'M41 highway', 'summer'],
  ['TJ', "Haft Ko'l", 'Seven Lakes', 'Семь озёр (Маргузор)', 'nature', 'Panjakent', 39.1356, 67.6614, 4.8, 290, 1, 1, 'Bepul', 'Shing qishlog‘i, Panjakent', '24/7', 'Iyun – oktabr', 0, 170,
    "Har biri o'z rangiga ega yettita tog' ko'li zanjiri — firuzadan to'q ko'kkacha.",
    'A chain of seven mountain lakes, each a different shade from turquoise to deep blue.',
    'Цепочка из семи горных озёр разного цвета.',
    'Seven Lakes (Tajikistan)', 'summer,autumn'],
  ['TJ', 'Qadimiy Panjakent', 'Ancient Penjikent', 'Древний Пенджикент', 'ancient', 'Panjakent', 39.4830, 67.6330, 4.4, 210, 0, 0, '15 somoni', 'Panjakent shahri', '08:00 – 17:00', 'Bahor', 0, 30,
    "\"O'rta Osiyo Pompeyi\" — V–VIII asr so'g'd shahri xarobalari va devoriy suratlar.",
    'The "Pompeii of Central Asia" — ruins of a 5th–8th century Sogdian city with murals.',
    '«Среднеазиатские Помпеи» — руины согдийского города V–VIII веков.',
    'Panjakent', 'spring,autumn'],
  ['TJ', 'Dushanbe — Rudakiy xiyoboni', 'Rudaki Park, Dushanbe', 'Парк Рудаки, Душанбе', 'city', 'Dushanbe', 38.5764, 68.7808, 4.6, 390, 1, 1, 'Bepul', 'Rudakiy prospekti, Dushanbe', '24/7', 'Kechqurun', 0, 160,
    "Poytaxtning markaziy bog'i: favvoralar, Ismoil Somoniy haykali va dunyodagi eng baland bayroq ustunlaridan biri.",
    'The central park of the capital with fountains, the Ismoil Somoni monument and a giant flagpole.',
    'Центральный парк столицы с фонтанами и памятником Исмоилу Сомони.',
    'Dushanbe', 'spring,summer,autumn'],
  ['TJ', "Fon tog'lari", 'Fann Mountains', 'Фанские горы', 'nature', 'Fon tog‘lari', 39.2000, 68.1000, 4.8, 260, 1, 1, 'Bepul', 'Sug‘d viloyati', '24/7', 'Iyul – sentabr', 0, 145,
    "5000 metrdan baland cho'qqilar, Alovuddin ko'llari va trekkingchilar uchun eng yaxshi marshrutlar.",
    'Peaks over 5,000 m, the Alauddin lakes and some of the best trekking routes in Central Asia.',
    'Вершины выше 5000 м, Алаудинские озёра и лучшие треккинговые маршруты.',
    'Fann Mountains', 'summer'],

  // ---------------- Turkmaniston ----------------
  ['TM', 'Darvaza gaz krateri', 'Darvaza Gas Crater', 'Газовый кратер Дарваза', 'nature', 'Qoraqum', 40.2525, 58.4397, 4.8, 520, 1, 1, 'Tur narxi', 'Qoraqum cho‘li, Ahal viloyati', '24/7', 'Kechasi, bahor va kuz', 1, 20,
    "1971 yildan beri yonib turgan \"Do'zax darvozasi\" — kechasi cho'l o'rtasida sehrli manzara.",
    'The "Gates of Hell", burning since 1971 — a surreal sight in the desert at night.',
    '«Врата ада», горящие с 1971 года, — завораживающее зрелище ночью.',
    'Darvaza gas crater', 'spring,autumn,winter'],
  ['TM', 'Qadimiy Marv', 'Ancient Merv', 'Древний Мерв', 'ancient', 'Mari', 37.6650, 62.1760, 4.7, 300, 0, 0, '10 manat', 'Bayramali, Mari viloyati', '08:00 – 18:00', 'Bahor va kuz', 1, 35,
    "Ipak yo'lining eng katta shaharlaridan biri: Sulton Sanjar maqbarasi va Ko'shk qal'alari.",
    'Once one of the largest cities on the Silk Road, with the Mausoleum of Sultan Sanjar.',
    'Один из крупнейших городов Шёлкового пути с мавзолеем султана Санджара.',
    'Merv', 'spring,autumn'],
  ['TM', "Ko'hna Urganch", 'Konye-Urgench', 'Кёнеургенч', 'ancient', "Ko'hna Urganch", 42.3300, 59.1500, 4.6, 240, 0, 0, '10 manat', 'Daşoguz viloyati', '08:00 – 18:00', 'Bahor', 0, 200,
    "Xorazmshohlar poytaxti: Qutlug' Temur minorasi (60 m) va To'rabekxonim maqbarasi.",
    'The capital of the Khwarazmshahs, with the 60 m Kutlug Timur minaret and Turabek Khanum mausoleum.',
    'Столица хорезмшахов с минаретом Кутлуг-Тимура (60 м).',
    'Konye-Urgench', 'spring,autumn'],
  ['TM', "Niso qal'asi", 'Nisa Fortress', 'Крепость Ниса', 'ancient', 'Ashxobod', 37.9985, 58.1997, 4.4, 180, 0, 0, '10 manat', 'Bagir qishlog‘i, Ashxobod yaqinida', '09:00 – 17:00', 'Bahor', 0, 30,
    "Parfiya podsholigining dastlabki poytaxti — YuNESKO merosi, Ko'pettog' etagida.",
    'An early capital of the Parthian Empire at the foot of the Kopet Dag — a UNESCO site.',
    'Ранняя столица Парфянского царства у подножия Копетдага.',
    'Nisa, Turkmenistan', 'spring,autumn'],
  ['TM', 'Mustaqillik yodgorligi', 'Independence Monument', 'Монумент Независимости', 'landmark', 'Ashxobod', 37.8890, 58.3850, 4.4, 230, 1, 1, 'Bepul', 'Ashxobod', '24/7', 'Kechqurun', 0, 45,
    "Oq marmar Ashxobodning ramzi: 118 metrlik monument va atrofidagi bog'lar.",
    'A symbol of white-marble Ashgabat: a 118 m monument surrounded by parks.',
    'Символ беломраморного Ашхабада: монумент высотой 118 м.',
    'Independence Monument (Turkmenistan)', 'spring,autumn,winter'],
  ['TM', "Yangiqal'a kanyoni", 'Yangykala Canyon', 'Каньон Янгикала', 'nature', 'Balkan viloyati', 40.0600, 55.3400, 4.7, 150, 1, 1, 'Tur narxi', 'Balkan viloyati', '24/7', 'Bahor va kuz', 0, 15,
    "Pushti, oq va qizil qatlamli kanyonlar — qadimiy okean tubida paydo bo'lgan \"Turkmaniston Mars'i\".",
    'Pink, white and red layered canyons formed on an ancient seabed — Turkmenistan’s "Mars".',
    'Розовые, белые и красные каньоны на дне древнего моря.',
    'Yangykala Canyon', 'spring,autumn']
];

// Xizmatlar (demo ma'lumotlar): [nomi, kategoriya, dLat, dLon, manzil, telefon, ish vaqti, narx, reyting, 24/7]
const SERVICE_CITIES = {
  Toshkent: {
    center: [41.3111, 69.2797], country: 'UZ',
    items: [
      ['Markaziy supermarket', 'shop', 0.006, -0.004, "Amir Temur shoh ko'chasi 15", '+998 71 200 10 01', '08:00 – 23:00', 2, 4.4, 0],
      ['Ipak Yo‘li mehmonxonasi', 'hotel', 0.001, 0.002, "Mirzo Ulug'bek shoh ko'chasi 45", '+998 71 200 10 02', '24/7', 3, 4.5, 1],
      ['Markaziy osh markazi', 'restaurant', -0.004, 0.005, 'Shota Rustaveli 12', '+998 71 200 10 03', '10:00 – 22:00', 1, 4.8, 0],
      ['Yoqilg‘i shoxobchasi 24', 'gas', 0.012, 0.008, "Bunyodkor shoh ko'chasi 3", '+998 71 200 10 04', '24/7', 1, 4.1, 1],
      ['Dorixona 24', 'pharmacy', -0.008, -0.003, "Labzak ko'chasi 8", '+998 71 200 10 05', '24/7', 1, 4.6, 1],
      ['Shahar klinik shifoxonasi', 'hospital', 0.009, 0.011, 'Chilonzor 2-mavze', '+998 71 200 10 06', '24/7', 2, 4.4, 1],
      ['Valyuta ayirboshlash va ATM', 'bank', -0.003, 0.006, "Amir Temur shoh ko'chasi 22", '+998 71 200 10 07', '24/7', 1, 4.2, 1],
      ['Markaziy avtoturargoh', 'parking', 0.005, 0.009, "Islom Karimov ko'chasi", '+998 71 200 10 08', '24/7', 2, 4.0, 1],
      ['Toshkent xalqaro aeroporti', 'airport', -0.054, 0.002, 'Kushbegi ko‘chasi', '—', '24/7', 2, 4.3, 1],
      ['Toshkent vokzali (Afrosiyob)', 'station', -0.022, 0.021, 'Turkiston ko‘chasi', '—', '24/7', 1, 4.5, 1],
      ['Shahar bepul Wi-Fi', 'wifi', 0.004, 0.007, "Amir Temur xiyoboni", '—', '24/7', 1, 4.0, 1],
      ['Silk Road ekskursiyalari', 'tour', -0.002, -0.006, "Amir Temur shoh ko'chasi 18", '+998 71 200 10 12', '09:00 – 19:00', 2, 4.8, 0]
    ]
  },
  Samarqand: {
    center: [39.6542, 66.9597], country: 'UZ',
    items: [
      ['Siyob bozori', 'shop', 0.008, 0.026, 'Siyob bozori, Samarqand', '—', '06:00 – 19:00', 1, 4.7, 0],
      ['Registon butik-mehmonxonasi', 'hotel', 0.002, 0.012, "Registon ko'chasi 12", '+998 66 200 20 02', '24/7', 3, 4.7, 1],
      ['Samarqand oshxonasi', 'restaurant', -0.003, 0.012, "Bibixonim ko'chasi 7", '+998 66 200 20 03', '10:00 – 22:00', 1, 4.8, 0],
      ['Yoqilg‘i shoxobchasi', 'gas', 0.009, -0.006, "Gagarin ko'chasi 40", '+998 66 200 20 04', '24/7', 1, 4.0, 1],
      ['Dorixona 24', 'pharmacy', -0.005, 0.014, "Registon ko'chasi 3", '+998 66 200 20 05', '24/7', 1, 4.5, 1],
      ['Viloyat ko‘p tarmoqli shifoxonasi', 'hospital', 0.007, -0.002, "Buyuk ipak yo'li 55", '+998 66 200 20 06', '24/7', 2, 4.3, 1],
      ['Bank va valyuta ayirboshlash', 'bank', -0.001, 0.008, "Amir Temur ko'chasi 9", '+998 66 200 20 07', '09:00 – 18:00', 1, 4.2, 0],
      ['Registon avtoturargohi', 'parking', 0.003, 0.016, 'Registon maydoni', '—', '07:00 – 22:00', 1, 4.1, 0],
      ['Samarqand aeroporti', 'airport', 0.042, -0.040, 'Samarqand xalqaro aeroporti', '—', '24/7', 2, 4.2, 1],
      ['Samarqand temir yo‘l vokzali', 'station', 0.030, -0.032, "Temiryo'l vokzali", '—', '24/7', 1, 4.3, 1],
      ['Registon Wi-Fi', 'wifi', 0.001, 0.016, 'Registon maydoni', '—', '08:00 – 22:00', 1, 3.9, 0],
      ['Samarqand gidlari', 'tour', -0.002, 0.013, "Registon ko'chasi 5", '+998 66 200 20 12', '08:00 – 20:00', 2, 4.8, 0]
    ]
  },
  Buxoro: {
    center: [39.7747, 64.4186], country: 'UZ',
    items: [
      ['Toqi Zargaron savdo gumbazi', 'shop', 0.000, -0.002, 'Toqi Zargaron, Buxoro', '—', '09:00 – 19:00', 2, 4.7, 0],
      ['Labi Hovuz mehmon uyi', 'hotel', -0.001, 0.002, 'Labi Hovuz yonida', '+998 65 200 30 02', '24/7', 2, 4.7, 1],
      ['Choyxona "Labi Hovuz"', 'restaurant', -0.001, 0.001, 'Labi Hovuz, Buxoro', '+998 65 200 30 03', '09:00 – 23:00', 1, 4.6, 0],
      ['Dorixona Buxoro 24', 'pharmacy', 0.004, 0.006, 'Mustaqillik ko‘chasi 4', '+998 65 200 30 05', '24/7', 1, 4.4, 1],
      ['Buxoro aeroporti', 'airport', -0.007, 0.050, 'Buxoro xalqaro aeroporti', '—', '24/7', 2, 4.1, 1],
      ['Buxoro gidlari', 'tour', 0.001, -0.001, 'Xo‘ja Nurobod ko‘chasi', '+998 65 200 30 12', '08:00 – 20:00', 2, 4.8, 0],
      ['Valyuta ayirboshlash', 'bank', 0.002, 0.000, 'Toqi Sarrofon', '—', '09:00 – 18:00', 1, 4.2, 0]
    ]
  },
  Almati: {
    center: [43.2380, 76.9450], country: 'KZ',
    items: [
      ['Yashil bozor', 'shop', 0.025, 0.010, 'Jibek Jo‘li 53, Almati', '—', '08:00 – 18:00', 2, 4.6, 0],
      ['Tog‘ manzarali mehmonxona', 'hotel', 0.004, 0.006, 'Abay prospekti, Almati', '+7 727 300 10 02', '24/7', 3, 4.6, 1],
      ['Qozoq milliy taomlari', 'restaurant', -0.003, 0.004, 'Panfilov ko‘chasi 98', '+7 727 300 10 03', '11:00 – 23:00', 2, 4.7, 0],
      ['Yoqilg‘i shoxobchasi 24', 'gas', 0.011, 0.009, 'Al-Farobiy prospekti', '+7 727 300 10 04', '24/7', 2, 4.2, 1],
      ['Dorixona 24/7', 'pharmacy', -0.004, 0.003, 'Dostiq prospekti', '+7 727 300 10 05', '24/7', 1, 4.5, 1],
      ['Shahar klinik shifoxonasi', 'hospital', 0.007, 0.012, 'Tole bi ko‘chasi', '+7 727 300 10 06', '24/7', 3, 4.4, 1],
      ['Almati xalqaro aeroporti', 'airport', 0.022, 0.110, 'Mailin ko‘chasi 2', '—', '24/7', 2, 4.3, 1],
      ['Almati-2 vokzali', 'station', 0.026, -0.005, 'Abilayxon prospekti', '—', '24/7', 1, 4.2, 1],
      ['Tyanshan turlari', 'tour', -0.002, 0.007, 'Dostiq prospekti 50', '+7 727 300 10 12', '09:00 – 19:00', 2, 4.8, 0]
    ]
  },
  Bishkek: {
    center: [42.8766, 74.6036], country: 'KG',
    items: [
      ['O‘sh bozori', 'shop', -0.003, -0.040, 'Beyshenaliyeva ko‘chasi', '—', '07:00 – 18:00', 1, 4.5, 0],
      ['Ala-Too mehmonxonasi', 'hotel', 0.002, 0.003, 'Chuy prospekti', '+996 312 400 10 02', '24/7', 2, 4.4, 1],
      ['Qirg‘iz milliy oshxonasi', 'restaurant', -0.004, 0.006, 'Kiev ko‘chasi', '+996 312 400 10 03', '10:00 – 23:00', 1, 4.7, 0],
      ['Dorixona 24', 'pharmacy', 0.003, -0.004, 'Manas prospekti', '+996 312 400 10 05', '24/7', 1, 4.4, 1],
      ['Manas xalqaro aeroporti', 'airport', 0.185, -0.130, 'Manas aeroporti', '—', '24/7', 2, 4.1, 1],
      ['Ot safari va turlar', 'tour', 0.001, 0.005, 'Erkindik bulvari', '+996 312 400 10 12', '09:00 – 19:00', 2, 4.8, 0],
      ['Valyuta ayirboshlash', 'bank', -0.001, 0.002, 'Chuy prospekti', '—', '09:00 – 19:00', 1, 4.3, 0]
    ]
  },
  Dushanbe: {
    center: [38.5764, 68.7808], country: 'TJ',
    items: [
      ['Mehrgon bozori', 'shop', 0.008, -0.010, 'Dushanbe', '—', '07:00 – 19:00', 1, 4.6, 0],
      ['Rudakiy mehmonxonasi', 'hotel', 0.002, 0.003, 'Rudakiy prospekti', '+992 37 500 10 02', '24/7', 3, 4.5, 1],
      ['Tojik osh markazi', 'restaurant', -0.003, 0.002, 'Rudakiy prospekti', '+992 37 500 10 03', '09:00 – 22:00', 1, 4.7, 0],
      ['Dorixona 24', 'pharmacy', 0.001, -0.002, 'Somoniy ko‘chasi', '+992 37 500 10 05', '24/7', 1, 4.3, 1],
      ['Dushanbe xalqaro aeroporti', 'airport', -0.031, 0.045, 'Dushanbe aeroporti', '—', '24/7', 2, 4.0, 1],
      ['Pomir ekspeditsiyalari', 'tour', 0.002, 0.001, 'Rudakiy prospekti', '+992 37 500 10 12', '09:00 – 18:00', 2, 4.8, 0]
    ]
  },
  Ashxobod: {
    center: [37.9601, 58.3261], country: 'TM',
    items: [
      ['Rus bozori', 'shop', 0.003, 0.010, 'Ashxobod markazi', '—', '08:00 – 19:00', 2, 4.4, 0],
      ['Oq shahar mehmonxonasi', 'hotel', -0.004, 0.005, 'Ashxobod', '+993 12 600 10 02', '24/7', 3, 4.3, 1],
      ['Turkman milliy taomlari', 'restaurant', 0.002, -0.003, 'Ashxobod', '+993 12 600 10 03', '10:00 – 22:00', 2, 4.5, 0],
      ['Ashxobod xalqaro aeroporti', 'airport', -0.040, 0.100, 'Ashxobod aeroporti', '—', '24/7', 2, 4.2, 1],
      ['Qoraqum turlari', 'tour', 0.001, 0.002, 'Ashxobod', '+993 12 600 10 12', '09:00 – 18:00', 3, 4.7, 0]
    ]
  },
  Astana: {
    center: [51.1283, 71.4305], country: 'KZ',
    items: [
      ['Xon Shatir savdo markazi', 'shop', 0.004, -0.027, 'Turon prospekti 37', '—', '10:00 – 22:00', 3, 4.6, 0],
      ['Boyterak mehmonxonasi', 'hotel', 0.002, 0.004, 'Nurjo‘l bulvari', '+7 717 300 20 02', '24/7', 3, 4.5, 1],
      ['Dasht oshxonasi', 'restaurant', -0.002, 0.003, 'Qabanboy botir prospekti', '+7 717 300 20 03', '11:00 – 23:00', 2, 4.6, 0],
      ['Astana xalqaro aeroporti', 'airport', -0.100, 0.050, 'Astana aeroporti', '—', '24/7', 2, 4.4, 1]
    ]
  }
};

const PHRASES = [
  ['greeting', 'Assalomu alaykum!', 'Здравствуйте!', 'Hello!'],
  ['greeting', 'Rahmat!', 'Спасибо!', 'Thank you!'],
  ['greeting', 'Kechirasiz…', 'Извините…', 'Excuse me…'],
  ['greeting', 'Ruscha yoki inglizcha gapirasizmi?', 'Вы говорите по-русски или по-английски?', 'Do you speak Russian or English?'],
  ['greeting', 'Xayr, salomat bo‘ling!', 'До свидания!', 'Goodbye!'],
  ['transport', 'Vokzal qayerda?', 'Где вокзал?', 'Where is the train station?'],
  ['transport', 'Aeroportga qancha turadi?', 'Сколько стоит до аэропорта?', 'How much is it to the airport?'],
  ['transport', 'Bu marshrutka markazga boradimi?', 'Эта маршрутка идёт в центр?', 'Does this minibus go to the centre?'],
  ['transport', 'Menga taksi chaqiring, iltimos.', 'Вызовите мне такси, пожалуйста.', 'Please call me a taxi.'],
  ['hotel', 'Men xona bron qilganman.', 'Я забронировал номер.', 'I have a room reservation.'],
  ['hotel', 'Wi-Fi paroli nima?', 'Какой пароль от Wi-Fi?', 'What is the Wi-Fi password?'],
  ['hotel', 'Ertalabki nonushta soat nechada?', 'Во сколько завтрак?', 'What time is breakfast?'],
  ['hotel', 'O‘tovda tunasak bo‘ladimi?', 'Можно переночевать в юрте?', 'Can we stay overnight in a yurt?'],
  ['food', 'Hisobni keltiring, iltimos.', 'Принесите счёт, пожалуйста.', 'Could I have the bill, please?'],
  ['food', 'Palov bormi?', 'Есть плов?', 'Do you have plov?'],
  ['food', 'Bu juda mazali!', 'Это очень вкусно!', 'This is delicious!'],
  ['food', 'Ko‘k choy, iltimos.', 'Зелёный чай, пожалуйста.', 'Green tea, please.'],
  ['emergency', 'Yordam bering!', 'Помогите!', 'Help!'],
  ['emergency', 'Politsiyani chaqiring!', 'Вызовите полицию!', 'Call the police!'],
  ['emergency', 'Menga shifokor kerak.', 'Мне нужен врач.', 'I need a doctor.'],
  ['emergency', 'Men yo‘limni yo‘qotdim.', 'Я заблудился.', 'I am lost.'],
  ['shopping', 'Bu qancha turadi?', 'Сколько это стоит?', 'How much is this?'],
  ['shopping', 'Karta bilan to‘lasam bo‘ladimi?', 'Можно оплатить картой?', 'Can I pay by card?'],
  ['shopping', 'Arzonroq qilib bering.', 'Сделайте подешевле.', 'Could you make it cheaper?'],
  ['shopping', 'Buni o‘rash mumkinmi?', 'Можно это упаковать?', 'Could you wrap this?']
];

const SAFETY = {
  UZ: ['102', '103', '101', '112', "Elchixonalar Toshkentda joylashgan. Mehmonxonada ro'yxatdan o'tish (registratsiya) majburiy — chekni saqlang.", 'Embassies are in Tashkent. Hotel registration is mandatory — keep the registration slips.'],
  KZ: ['102', '103', '101', '112', "112 — yagona favqulodda raqam. Elchixonalar Astanada, konsulliklar Almatida.", 'Dial 112 for any emergency. Embassies are in Astana, consulates in Almaty.'],
  KG: ['102', '103', '101', '112', "Tog'larga chiqishdan oldin marshrutni qutqaruv xizmatiga xabar qiling.", 'Register your route with the rescue service before mountain trekking.'],
  TJ: ['102', '103', '101', '112', "Tog'li Badaxshon (GBAO) uchun maxsus ruxsatnoma kerak — viza bilan birga oling.", 'A special GBAO permit is required for the Pamirs — get it with your e-visa.'],
  TM: ['02', '03', '01', '03', "Turkmanistonga kirish uchun taklifnoma va viza kerak. Darvazaga faqat litsenziyali tur bilan boring.", 'An invitation letter and visa are required. Visit Darvaza with a licensed tour.']
};

const CURRENCIES = [
  ['USD', 'AQSh dollari', '$', 1],
  ['EUR', 'Yevro', '€', 1.08],
  ['RUB', 'Rossiya rubli', '₽', 0.011],
  ['UZS', "O'zbek so'mi", 'so‘m', 0.000079],
  ['KZT', 'Qozog‘iston tengesi', '₸', 0.0019],
  ['KGS', 'Qirg‘iz somi', 'с', 0.0115],
  ['TJS', 'Tojik somonisi', 'SM', 0.094],
  ['TMT', 'Turkman manati', 'm', 0.2857],
  ['CNY', 'Xitoy yuani', '¥', 0.14],
  ['TRY', 'Turk lirasi', '₺', 0.029]
];

const USERS = [
  ['Aziz Karimov', 'demo@travel.uz', 'demo1234', '#168b83'],
  ['Lola Yusupova', 'lola@travel.uz', 'lola1234', '#d94b86'],
  ['Aibek Nurlanov', 'aibek@travel.uz', 'aibek1234', '#c18a27'],
  ['Aigerim Toktogulova', 'aigerim@travel.uz', 'aigerim1234', '#6366f1'],
  ['Farrukh Rahimov', 'farrukh@travel.uz', 'farrukh1234', '#0ea5e9']
];

export function seedIfNeeded(force = false) {
  if (!force && getMeta('seeded') === '1' && getMeta('seed_version') === SEED_VERSION) return false;

  db.exec('BEGIN');
  try {
    for (const tbl of ['post_likes', 'posts', 'reviews', 'favorites', 'expenses', 'trip_items', 'trips',
      'sessions', 'safety', 'phrases', 'currencies', 'services', 'places', 'countries', 'users', 'media_cache', 'meta']) {
      db.exec(`DELETE FROM ${tbl}`);
    }
    db.exec('DELETE FROM sqlite_sequence');

    const insCountry = db.prepare(`
      INSERT INTO countries (code, name_uz, name_en, name_ru, capital_uz, capital_en, capital_ru,
        currency, language, population, timezone, flag, lat, lon, description_uz, description_en, description_ru)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const countryIds = {};
    for (const c of COUNTRIES) {
      const r = insCountry.run(...c);
      countryIds[c[0]] = Number(r.lastInsertRowid);
    }

    const insPlace = db.prepare(`
      INSERT INTO places (country_id, name, name_en, name_ru, type, city, lat, lon, rating, reviews_count,
        open_24_7, free_entry, entrance_fee, address, hours, best_time, featured, hue,
        description_uz, description_en, description_ru, wiki, seasons)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const placeIds = {};
    for (const p of PLACES) {
      const [code, ...rest] = p;
      const r = insPlace.run(countryIds[code], ...rest);
      placeIds[rest[0]] = Number(r.lastInsertRowid);
    }

    const insService = db.prepare(`
      INSERT INTO services (country_id, city, name, category, lat, lon, address, phone, hours, price_level, rating, open_24_7, description)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const [city, data] of Object.entries(SERVICE_CITIES)) {
      const [clat, clon] = data.center;
      for (const [name, category, dLat, dLon, address, phone, hours, price, rating, open247] of data.items) {
        insService.run(countryIds[data.country], city, name, category,
          Number((clat + dLat).toFixed(5)), Number((clon + dLon).toFixed(5)),
          address, phone, hours, price, rating, open247,
          `${name} — ${city} shahridagi xizmat.`);
      }
    }

    const insPhrase = db.prepare('INSERT INTO phrases (category, uz, ru, en) VALUES (?,?,?,?)');
    for (const p of PHRASES) insPhrase.run(...p);

    const insSafety = db.prepare(`INSERT INTO safety (country_id, police, ambulance, fire, general, embassy_note_uz, embassy_note_en)
      VALUES (?,?,?,?,?,?,?)`);
    for (const [code, s] of Object.entries(SAFETY)) insSafety.run(countryIds[code], ...s);

    const insCurrency = db.prepare('INSERT INTO currencies (code, name, symbol, rate_usd) VALUES (?,?,?,?)');
    for (const c of CURRENCIES) insCurrency.run(...c);

    const insUser = db.prepare('INSERT INTO users (name, email, password_hash, avatar_color) VALUES (?,?,?,?)');
    const userIds = [];
    for (const [name, email, pass, color] of USERS) {
      const r = insUser.run(name, email, hashPassword(pass), color);
      userIds.push(Number(r.lastInsertRowid));
    }

    const insPost = db.prepare('INSERT INTO posts (user_id, place_id, text) VALUES (?,?,?)');
    const posts = [
      [1, placeIds['Registon'], "Registonda kechki yorug'lik shousi — umrimdagi eng go'zal manzara. Ertalab soat 8 da borsangiz, odam deyarli bo'lmaydi."],
      [3, placeIds['Charin kanyoni'], "Charinga Almatidan ertalab 6 da chiqdik. Quyosh chiqishida qoyalar qip-qizil yonadi! Suv va bosh kiyim oling. 🏜️"],
      [4, placeIds["So'nko'l"], "So'nko'lda o'tovda tunadik: kechasi harorat +3°C, lekin yulduzlar shunday yaqinki... Issiq kiyim albatta oling."],
      [5, placeIds['Pomir trakti'], "Pomir traktini 7 kunda bosib o'tdik. GBAO ruxsatnomasini e-viza bilan birga oling, postlarda so'rashadi."],
      [2, placeIds["Ichan Qal'a"], "Xivada Islom Xo'ja minorasiga chiqing — butun Ichan Qal'a kaftdagidek ko'rinadi. Kompleks chiptasi 2 kun amal qiladi."],
      [3, placeIds['Darvaza gaz krateri'], "Darvaza kechasi butunlay boshqacha. Ashxoboddan 4 soatlik yo'l, cho'lda chodirda tunash — unutilmas tajriba. 🔥"]
    ];
    for (const p of posts) insPost.run(userIds[p[0] - 1], p[1], p[2]);

    const insLike = db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?,?)');
    [[1, 2], [1, 3], [1, 4], [2, 1], [2, 5], [3, 1], [3, 2], [3, 5], [4, 1], [5, 1], [5, 4], [6, 2]]
      .forEach(([p, u]) => insLike.run(p, userIds[u - 1]));

    const insReview = db.prepare('INSERT INTO reviews (user_id, place_id, rating, text) VALUES (?,?,?,?)');
    const reviews = [
      [2, placeIds['Registon'], 5, "Sharq me'morchiligining eng go'zal namunasi. Kechqurun yoritilganda ajoyib."],
      [3, placeIds['Registon'], 5, 'Bir soat ham kam. Har bir madrasa ichida hunarmandlar ustaxonasi bor.'],
      [4, placeIds['Shohi Zinda'], 5, 'Koshinlarning ranglari quyosh nurida o‘zgaradi. Ertalab borishni maslahat beraman.'],
      [1, placeIds["Issiqko'l"], 5, 'Suv tiniq, tog‘lar manzarasi ajoyib. Iyul oxirida suv iliq bo‘ladi.'],
      [5, placeIds['Charin kanyoni'], 5, 'Qasrlar vodiysi bo‘ylab 3 km piyoda yurdik — har burilishda yangi manzara.'],
      [2, placeIds["Iskandarko'l"], 5, 'Ko‘l rangi suratlardagidan ham chiroyli. Sharsharani ham ko‘ring.'],
      [1, placeIds["Buxoro Ark qal'asi"], 4, 'Muzeylar qiziqarli, lekin yozda tushda juda issiq.'],
      [4, placeIds['Medeu'], 5, 'Qishda konkida uchish va keyin Shimbuloqqa kanatka — ideal kun!'],
      [3, placeIds['Qadimiy Marv'], 5, "Sulton Sanjar maqbarasi ulug'vor. Gid bilan borish shart."],
      [5, placeIds["Ichan Qal'a"], 5, 'Kechqurun devorlar ustidan quyosh botishini tomosha qiling.']
    ];
    for (const r of reviews) insReview.run(userIds[r[0] - 1], r[1], r[2], r[3]);

    db.exec(`
      UPDATE places SET
        rating = ROUND((rating * reviews_count + COALESCE((SELECT SUM(rating) FROM reviews WHERE place_id = places.id), 0)) /
          (reviews_count + COALESCE((SELECT COUNT(*) FROM reviews WHERE place_id = places.id), 0)), 1),
        reviews_count = reviews_count + COALESCE((SELECT COUNT(*) FROM reviews WHERE place_id = places.id), 0)
    `);

    const insTrip = db.prepare(`INSERT INTO trips (user_id, title, country, city, start_date, end_date, notes)
      VALUES (?,?,?,?,?,?,?)`);
    const t1 = Number(insTrip.run(userIds[0], "Ipak yo'li: Samarqand – Buxoro – Xiva", "O'zbekiston", 'Samarqand',
      '2027-04-10', '2027-04-14', "Afrosiyob poyezdida Samarqanddan Buxoroga, keyin Xivaga.").lastInsertRowid);
    const t2 = Number(insTrip.run(userIds[0], "Qirg'iziston tog'lari", "Qirg'iziston", 'Bishkek',
      '2027-07-05', '2027-07-09', "Ala-Archa, Issiqko'l va So'nko'lda o'tovda tunash.").lastInsertRowid);

    const insItem = db.prepare('INSERT INTO trip_items (trip_id, place_id, day, note, position) VALUES (?,?,?,?,?)');
    insItem.run(t1, placeIds['Registon'], 1, 'Ertalab 9:00 da', 1);
    insItem.run(t1, placeIds['Shohi Zinda'], 1, 'Tushdan keyin', 2);
    insItem.run(t1, placeIds["Buxoro Ark qal'asi"], 3, 'Afrosiyob 08:00', 1);
    insItem.run(t1, placeIds['Poi Kalon'], 3, 'Quyosh botishi', 2);
    insItem.run(t1, placeIds["Ichan Qal'a"], 5, 'Butun kun', 1);
    insItem.run(t2, placeIds["Ala-Archa milliy bog'i"], 1, 'Trekking', 1);
    insItem.run(t2, placeIds["Issiqko'l"], 2, 'Plyaj', 1);
    insItem.run(t2, placeIds["So'nko'l"], 4, 'O‘tovda tunash', 1);

    const insFav = db.prepare('INSERT OR IGNORE INTO favorites (user_id, place_id) VALUES (?,?)');
    insFav.run(userIds[0], placeIds['Registon']);
    insFav.run(userIds[0], placeIds["Issiqko'l"]);
    insFav.run(userIds[0], placeIds['Charin kanyoni']);

    const insExpense = db.prepare(`INSERT INTO expenses (user_id, trip_id, category, amount, currency, note, date)
      VALUES (?,?,?,?,?,?,?)`);
    const exps = [
      [t1, 'hotel', 1200000, 'UZS', 'Samarqand mehmonxonasi 2 kecha', '2027-04-10'],
      [t1, 'food', 350000, 'UZS', 'Palov va choyxona', '2027-04-10'],
      [t1, 'transport', 280000, 'UZS', 'Afrosiyob chiptasi', '2027-04-12'],
      [t1, 'tickets', 195000, 'UZS', 'Muzey chiptalari', '2027-04-11'],
      [t1, 'shopping', 40, 'USD', 'Suzana va sopol buyumlar', '2027-04-13'],
      [t2, 'hotel', 4500, 'KGS', 'O‘tov lager', '2027-07-08'],
      [t2, 'transport', 6000, 'KGS', 'Haydovchi bilan mashina', '2027-07-05']
    ];
    for (const [trip, cat, amt, cur, note, date] of exps) insExpense.run(userIds[0], trip, cat, amt, cur, note, date);

    setMeta('seeded', '1');
    setMeta('seed_version', SEED_VERSION);
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const force = process.argv.includes('--force');
  console.log(seedIfNeeded(force) ? '✅ Baza to‘ldirildi (O‘rta Osiyo)' : 'ℹ️ Baza allaqachon to‘ldirilgan (--force bilan qayta yozing)');
}
