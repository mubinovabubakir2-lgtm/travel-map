import { db, getMeta, setMeta } from './db.js';
import { hashPassword } from './auth.js';

const COUNTRIES = [
  ['UZ', "O'zbekiston", 'Uzbekistan', 'Узбекистан', 'Toshkent', 'Tashkent', 'Ташкент', 'UZS', "o'zbek", 36000000, 'Asia/Tashkent', '🇺🇿', 41.2995, 69.2401,
    "Buyuk ipak yo'lining yuragi, Registon, Buxoro va Xiva kabi qadimiy shaharlar mamlakati.",
    'The heart of the Silk Road, home to Samarkand, Bukhara and Khiva.',
    'Сердце Великого шёлкового пути, Самарканд, Бухара и Хива.'],
  ['TR', 'Turkiya', 'Türkiye', 'Турция', 'Anqara', 'Ankara', 'Анкара', 'TRY', 'turk', 85000000, 'Europe/Istanbul', '🇹🇷', 39.9334, 32.8597,
    "Ikki qit'aga tutashgan, sultonlar merosi va go'zal qirg'oqlar diyori.",
    'A bridge between two continents with Ottoman heritage and beautiful coasts.',
    'Страна на стыке двух континентов с османским наследием.'],
  ['FR', 'Fransiya', 'France', 'Франция', 'Parij', 'Paris', 'Париж', 'EUR', 'fransuz', 68000000, 'Europe/Paris', '🇫🇷', 48.8566, 2.3522,
    "San'at, moda va gastronomiya poytaxti, dunyodagi eng ko'p tashrif buyuriladigan shahar.",
    'The capital of art, fashion and gastronomy, the most visited city in the world.',
    'Столица искусства, моды и гастрономии.'],
  ['IT', 'Italiya', 'Italy', 'Италия', 'Rim', 'Rome', 'Рим', 'EUR', 'italyan', 59000000, 'Europe/Rome', '🇮🇹', 41.9028, 12.4964,
    "Antik Rim xarobalari, Uyg'onish davri san'ati va mazali taomlar mamlakati.",
    'Land of Roman ruins, Renaissance art and unforgettable food.',
    'Страна античных руин, искусства Возрождения и вкусной еды.'],
  ['ES', 'Ispaniya', 'Spain', 'Испания', 'Madrid', 'Madrid', 'Мадрид', 'EUR', 'ispan', 48000000, 'Europe/Madrid', '🇪🇸', 40.4168, -3.7038,
    "Flamenko, sangriya va Gaudi me'morchiligi bilan mashhur quyoshli mamlakat.",
    'Sunny country famous for flamenco, tapas and Gaudí architecture.',
    'Солнечная страна фламенко, тапас и архитектуры Гауди.'],
  ['AE', 'Birlashgan Arab Amirliklari', 'United Arab Emirates', 'ОАЭ', 'Abu-Dabi', 'Abu Dhabi', 'Абу-Даби', 'AED', 'arab', 10000000, 'Asia/Dubai', '🇦🇪', 24.4539, 54.3773,
    "Cho'l qumlari ustida qurilgan osmono'par binolar va hashamatli kurortlar mamlakati.",
    'Skyscrapers rising from the desert, luxury resorts and gold souks.',
    'Небоскрёбы среди пустыни, роскошные курорты и золотые рынки.'],
  ['US', 'AQSh', 'United States', 'США', 'Vashington', 'Washington', 'Вашингтон', 'USD', 'ingliz', 335000000, 'America/New_York', '🇺🇸', 38.9072, -77.0369,
    "Okeandan okeanga cho'zilgan, metropolislar va milliy bog'lar mamlakati.",
    'From coast to coast: megacities, national parks and endless roads.',
    'От океана до океана: мегаполисы, национальные парки и дороги.'],
  ['JP', 'Yaponiya', 'Japan', 'Япония', 'Tokio', 'Tokyo', 'Токио', 'JPY', 'yapon', 124000000, 'Asia/Tokyo', '🇯🇵', 35.6762, 139.6503,
    "An'ana va kelajak uyg'unlashgan, sakura va texnologiya yurti.",
    'Where tradition meets the future: sakura, temples and neon lights.',
    'Где традиции встречаются с будущим: сакура, храмы и неон.'],
  ['EG', 'Misr', 'Egypt', 'Египет', 'Qohira', 'Cairo', 'Каир', 'EGP', 'arab', 112000000, 'Africa/Cairo', '🇪🇬', 30.0444, 31.2357,
    "Piramidalar, fir'avnlar tarixi va Qizil dengiz plyajlari mamlakati.",
    'Land of pyramids, pharaohs and Red Sea beaches.',
    'Страна пирамид, фараонов и пляжей Красного моря.'],
  ['IN', 'Hindiston', 'India', 'Индия', 'Nyu-Dehli', 'New Delhi', 'Нью-Дели', 'INR', 'hind', 1430000000, 'Asia/Kolkata', '🇮🇳', 28.6139, 77.209,
    "Ranglar, ziravorlar va ma'naviyat bilan to'la qadimiy tsivilizatsiya.",
    'A ancient civilisation bursting with colours, spices and spirituality.',
    'Древняя цивилизация красок, специй и духовности.'],
  ['GR', 'Gretsiya', 'Greece', 'Греция', 'Afina', 'Athens', 'Афины', 'EUR', 'yunon', 10000000, 'Europe/Athens', '🇬🇷', 37.9838, 23.7275,
    "Afina Akropoli, oq uylar va Egey dengizi orollari mamlakati.",
    'Home of the Acropolis, whitewashed islands and the Aegean Sea.',
    'Акрополь, белые дома и острова Эгейского моря.'],
  ['TH', 'Tailand', 'Thailand', 'Таиланд', 'Bangkok', 'Bangkok', 'Бангкок', 'THB', 'tay', 72000000, 'Asia/Bangkok', '🇹🇭', 13.7563, 100.5018,
    "Oltin ibodatxonalar, tropik orollar va ko'cha taomlari mamlakati.",
    'Golden temples, tropical islands and world-famous street food.',
    'Золотые храмы, тропические острова и уличная еда.'],
  ['GB', 'Buyuk Britaniya', 'United Kingdom', 'Великобритания', 'London', 'London', 'Лондон', 'GBP', 'ingliz', 68000000, 'Europe/London', '🇬🇧', 51.5074, -0.1278,
    "Qirollik an'analari, muzeylar va zamonaviy madaniyat markazi.",
    'Royal traditions, world-class museums and modern culture.',
    'Королевские традиции, музеи и современная культура.'],
  ['DE', 'Germaniya', 'Germany', 'Германия', 'Berlin', 'Berlin', 'Берлин', 'EUR', 'nemis', 84000000, 'Europe/Berlin', '🇩🇪', 52.52, 13.405,
    "Qal'alar, tarix va aniq tartib mamlakati, Yevropaning markazida.",
    'Castles, history and precision in the heart of Europe.',
    'Замки, история и порядок в центре Европы.'],
  ['BR', 'Braziliya', 'Brazil', 'Бразилия', 'Braziliya', 'Brasília', 'Бразилиа', 'BRL', 'portugal', 216000000, 'America/Sao_Paulo', '🇧🇷', -15.7939, -47.8828,
    "Amazonka o'rmonlari, karnaval va futbol ishtiyoqi mamlakati.",
    'Amazon rainforest, carnival and the passion for football.',
    'Амазония, карнавал и страсть к футболу.'],
  ['PE', 'Peru', 'Peru', 'Перу', 'Lima', 'Lima', 'Лима', 'PEN', 'ispan', 34000000, 'America/Lima', '🇵🇪', -12.0464, -77.0428,
    "Inklar merosi, And tog'lari va Machu Pikchu yurti.",
    'Inca heritage, the Andes and Machu Picchu.',
    'Наследие инков, Анды и Мачу-Пикчу.']
];

const PLACES = [
  // Uzbekistan
  ['UZ', 'Registon', 'Registan', 'Регистан', 'ancient', 'Samarqand', 39.6547, 66.9758, 4.9, 1280, 0, 0, '40 000 so‘m', 'Registon maydoni, Samarqand', '08:00 – 19:00', 'Bahor va kuz', 1, 168,
    "Uch madrasadan iborat Sharq me'morchiligining eng mashhur ansambli, Samarqandning yuragi.",
    'The iconic ensemble of three madrasahs and the heart of Samarkand.',
    'Знаменитый ансамбль из трёх медресе, сердце Самарканда.'],
  ['UZ', "Buxoro Ark qal'asi", 'Ark of Bukhara', 'Крепость Арк', 'ancient', 'Buxoro', 39.7747, 64.4112, 4.7, 860, 0, 0, '30 000 so‘m', 'Mustaqillik ko‘chasi, Buxoro', '09:00 – 18:00', 'Aprel – iyun', 0, 32,
    "Miloddan avvalgi davrga borib taqaladigan qal'a, Buxoro hukmdorlarining qarorgohi.",
    'A fortress dating back to antiquity, residence of Bukhara rulers.',
    'Крепость, восходящая к античности, резиденция бухарских правителей.'],
  ['UZ', "Xiva — Ichan Qal'a", 'Khiva Itchan Kala', 'Хива Ичан-Кала', 'city', 'Xiva', 41.3783, 60.3639, 4.8, 940, 0, 0, '50 000 so‘m', 'Ichan Qal’a, Xiva', '08:00 – 20:00', 'Bahor', 1, 190,
    "Devorlar ichida saqlanib qolgan ochiq osmon ostidagi muzey-shahar.",
    'An open-air museum city preserved inside ancient walls.',
    'Город-музей под открытым небом внутри древних стен.'],
  // Türkiye
  ['TR', 'Aya Sofya', 'Hagia Sophia', 'Святая София', 'religious', 'Istanbul', 41.0086, 28.9802, 4.9, 2100, 0, 1, 'Bepul', 'Sultanahmet, Istanbul', '09:00 – 18:00', 'Butun yil', 1, 30,
    "1500 yillik tarixga ega, Vizantiya va Usmonli merosini birlashtirgan buyuk ibodatxona.",
    'A 1500-year-old monument blending Byzantine and Ottoman heritage.',
    'Памятник 1500-летней истории, соединивший византийское и османское наследие.'],
  ['TR', 'Kappadokiya', 'Cappadocia', 'Каппадокия', 'nature', 'Nevşehir', 38.6431, 34.8289, 4.9, 1740, 1, 0, 'Vodiylar bepul', 'Nevşehir viloyati', '24/7', 'Aprel – iyun, sentabr', 1, 22,
    "Peri bacalar yuqorisida havo shari bilan uchish — dunyodagi eng unutilmas manzaralardan biri.",
    'Hot-air balloon flights above fairy chimneys — a once-in-a-lifetime view.',
    'Полёты на воздушных шарах над сказочными дымоходами.'],
  ['TR', 'Galata minorasi', 'Galata Tower', 'Галатская башня', 'landmark', 'Istanbul', 41.0256, 28.9741, 4.6, 990, 0, 0, '650 TL', 'Bereketzade, Istanbul', '09:00 – 22:00', 'Kechqurun', 0, 38,
    "Istanbulning tarixiy yarim orolini 360° ko'rish uchun eng yaxshi nuqta.",
    'The best 360° viewpoint over historic Istanbul.',
    'Лучшая точка обзора исторического Стамбула.'],
  // France
  ['FR', 'Eyfel minorasi', 'Eiffel Tower', 'Эйфелева башня', 'landmark', 'Parij', 48.8584, 2.2945, 4.8, 3200, 0, 0, '29 €', 'Champ de Mars, 75007 Paris', '09:30 – 23:00', 'Kechqurun', 1, 42,
    "Parijning ramzi, kechqurun yorug'lik shousi bilan yana-da go'zal.",
    'The symbol of Paris, even more magical during the evening light show.',
    'Символ Парижа, особенно красивый вечером.'],
  ['FR', 'Luvr muzeyi', 'Louvre Museum', 'Лувр', 'museum', 'Parij', 48.8606, 2.3376, 4.8, 2900, 0, 0, '22 €', 'Rue de Rivoli, 75001 Paris', '09:00 – 18:00', 'Seshanba – juma', 1, 260,
    "Dunyodagi eng katta san'at muzeyi: Mona Liza va 35 000 dan ortiq asarlar.",
    "The world's largest art museum, home to the Mona Lisa.",
    'Крупнейший художественный музей мира, здесь живёт Мона Лиза.'],
  ['FR', 'Mon-Sen-Mishel', 'Mont Saint-Michel', 'Мон-Сен-Мишель', 'religious', 'Normandiya', 48.6361, -1.5115, 4.7, 1200, 0, 0, '13 €', 'Normandiya, Fransiya', '09:30 – 18:00', 'Suv ko‘tarilishida', 0, 210,
    "Dengiz suvi bilan o'ralgan orol-qal'a, Fransiyaning eng go'zal manzaralaridan biri.",
    'A tidal island fortress, one of the most beautiful sights in France.',
    'Остров-крепость, окружённый приливами.'],
  // Italy
  ['IT', 'Kolizey', 'Colosseum', 'Колизей', 'ancient', 'Rim', 41.8902, 12.4922, 4.8, 2600, 0, 0, '18 €', 'Piazza del Colosseo, Roma', '08:30 – 19:15', 'Erta tong', 1, 18,
    "Qadimgi Rimning 50 000 tomoshabinga mo'ljallangan gladiatorlar arenasi.",
    "Ancient Rome's 50,000-seat gladiator arena.",
    'Арена гладиаторов Древнего Рима на 50 000 зрителей.'],
  ['IT', 'Piza minorasi', 'Leaning Tower of Pisa', 'Пизанская башня', 'landmark', 'Piza', 43.723, 10.3966, 4.6, 1500, 0, 0, '20 €', 'Piazza dei Miracoli, Pisa', '09:00 – 20:00', 'Aprel – oktabr', 0, 52,
    "Og'ishgan minorasi bilan dunyoga mashhur, Italiyaning eng ko'p suratga olinadigan joyi.",
    'Famous worldwide for its tilt, one of the most photographed places in Italy.',
    'Знаменитая своим наклоном башня.'],
  ['IT', 'Venetsiya kanallari', 'Venice Canals', 'Каналы Венеции', 'city', 'Venetsiya', 45.4408, 12.3155, 4.7, 2200, 1, 0, 'Gondola 90 €', 'Venetsiya, Italiya', '24/7', 'May – sentabr', 1, 200,
    "Suv ustida qurilgan shahar, gondolalar va ko'priklar labirinti.",
    'A city built on water: gondolas, bridges and endless alleys.',
    'Город на воде: гондолы, мосты и лабиринты улиц.'],
  // Spain
  ['ES', "Sagrada Familia", 'Sagrada Família', 'Саграда Фамилия', 'religious', 'Barselona', 41.4036, 2.1744, 4.8, 1900, 0, 0, '26 €', 'Carrer de Mallorca, Barcelona', '09:00 – 20:00', 'Ertalab', 1, 45,
    "Gaudi asari, qurilishi 140 yildan ortiq davom etayotgan noyob sobor.",
    "Gaudí's masterpiece, under construction for over 140 years.",
    'Шедевр Гауди, строящийся уже более 140 лет.'],
  ['ES', 'Alhambra', 'Alhambra', 'Альгамбра', 'ancient', 'Granada', 37.1761, -3.5881, 4.9, 1600, 0, 0, '19 €', 'Calle Real de la Alhambra, Granada', '08:30 – 20:00', 'Bahor', 1, 150,
    "Mavrlar saroyi va bog'lari, islom me'morchiligining Yevropadagi eng go'zal namunasi.",
    'Moorish palace and gardens, the finest Islamic architecture in Europe.',
    'Мавританский дворец и сады, лучшая исламская архитектура Европы.'],
  ['ES', 'Park Guell', 'Park Güell', 'Парк Гуэля', 'nature', 'Barselona', 41.4145, 2.1527, 4.6, 1300, 0, 0, '10 €', "Carrer d'Olot, Barcelona", '09:30 – 19:30', 'Kunduzi', 0, 95,
    "Gaudining rang-barang mozaikali bog'i, shahar ustidagi eng chiroyli panorama.",
    "Gaudí's colourful mosaic park with panoramic city views.",
    'Красочный мозаичный парк Гауди с панорамой города.'],
  // UAE
  ['AE', 'Burj Khalifa', 'Burj Khalifa', 'Бурдж-Халифа', 'landmark', 'Dubay', 25.1972, 55.2744, 4.8, 3100, 0, 0, '169 AED', '1 Sheikh Mohammed bin Rashid Blvd, Dubai', '08:30 – 23:00', 'Quyosh botishida', 1, 205,
    "Dunyodagi eng baland bino (828 m), 124-qavatdan cho'l va shahar manzarasi.",
    "The world's tallest building (828 m) with desert and city views.",
    'Самое высокое здание мира (828 м).'],
  ['AE', 'Shayx Zayd masjidi', 'Sheikh Zayed Mosque', 'Мечеть шейха Зайда', 'religious', 'Abu-Dabi', 24.4129, 54.4754, 4.9, 1500, 0, 1, 'Bepul', 'Al Rawdah, Abu Dhabi', '09:00 – 22:00', 'Kechqurun', 1, 195,
    "Oq marmar va dunyodagi eng katta gilam bilan mashhur hashamatli masjid.",
    'White marble mosque famous for its enormous hand-knotted carpet.',
    'Мечеть из белого мрамора со знаменитым ковром.'],
  ['AE', 'Dubai Mall', 'Dubai Mall', 'Дубай Молл', 'shop', 'Dubay', 25.1985, 55.2796, 4.7, 2400, 1, 1, 'Bepul', 'Financial Center Rd, Dubai', '10:00 – 00:00', 'Kechqurun', 1, 220,
    "Dunyodagi eng katta savdo markazlaridan biri: 1200 do'kon, akvarium va favvoralar.",
    'One of the largest malls in the world: 1200 shops, aquarium and fountains.',
    'Один из крупнейших торговых центров мира.'],
  // USA
  ['US', 'Ozodlik haykali', 'Statue of Liberty', 'Статуя Свободы', 'landmark', 'Nyu-York', 40.6892, -74.0445, 4.7, 2800, 0, 0, '25 $', 'Liberty Island, New York', '09:00 – 17:00', 'Ertalab', 1, 175,
    "Amerika erkinligining ramzi, Nyu-York bandargohidagi orolda joylashgan.",
    "America's symbol of freedom in New York Harbour.",
    'Символ свободы Америки в нью-йоркской гавани.'],
  ['US', 'Grand Canyon', 'Grand Canyon', 'Гранд-Каньон', 'nature', 'Arizona', 36.1069, -112.1129, 4.9, 2100, 1, 0, '35 $ (kirish)', 'Arizona, AQSh', '24/7', 'Aprel – may, sentabr', 1, 20,
    "Kolorado daryosi 6 million yil davomida o'yib yaratgan ulkan darvoza.",
    'A vast canyon carved by the Colorado River over millions of years.',
    'Огромный каньон, созданный рекой Колорадо.'],
  ['US', 'Golden Gate', 'Golden Gate Bridge', 'Золотые ворота', 'landmark', 'San-Fransisko', 37.8199, -122.4783, 4.7, 1600, 1, 1, 'Bepul', 'Golden Gate Bridge, San Francisco', '24/7', 'Tumanli tong', 0, 205,
    "San-Fransisko tumanlari orasidan ko'ringan qizil ko'prik, shaharning ramzi.",
    "San Francisco's iconic red bridge rising through the fog.",
    'Красный мост, символ Сан-Франциско.'],
  // Japan
  ['JP', 'Fudzi tog‘i', 'Mount Fuji', 'Гора Фудзи', 'nature', 'Tokio', 35.3606, 138.7274, 4.9, 2500, 1, 0, 'Bepul', 'Yamanashi / Shizuoka', '24/7', 'Iyul – sentabr', 1, 210,
    "Yaponiyaning muqaddas vulqoni va milliy ramzi, sakura mavsumida ayniqsa go'zal.",
    "Japan's sacred volcano and national symbol.",
    'Священный вулкан и символ Японии.'],
  ['JP', 'Fushimi Inari', 'Fushimi Inari Shrine', 'Фусими Инари', 'religious', 'Kioto', 34.9671, 135.7727, 4.8, 1400, 1, 1, 'Bepul', '68 Fukakusa Yabunouchicho, Kyoto', '24/7', 'Erta tong', 1, 8,
    "Minglab qizil torii darvozalari orqali tog'ga chiqadigan muyulish.",
    'Thousands of vermilion torii gates winding up the mountain.',
    'Тысячи красных тории на склоне горы.'],
  ['JP', 'Tokio Skytree', 'Tokyo Skytree', 'Токио Скайтри', 'landmark', 'Tokio', 35.7101, 139.8107, 4.6, 1100, 0, 0, '2100 ¥', '1-1-2 Oshiage, Sumida City', '10:00 – 21:00', 'Quyosh botishida', 0, 240,
    "634 metrlik minora, shahar va Fudzi tog'ining eng yaxshi panoramasi.",
    "A 634 m tower with the best views of Tokyo and Mount Fuji.",
    '634-метровая башня с панорамой Токио и Фудзи.'],
  // Egypt
  ['EG', 'Giza piramidalari', 'Great Pyramids of Giza', 'Пирамиды Гизы', 'ancient', 'Qohira', 29.9792, 31.1342, 4.9, 3300, 0, 0, '540 EGP', 'Al Haram, Giza', '08:00 – 17:00', 'Oktyabr – aprel', 1, 35,
    "Dunyoning yetti mo''jizasidan biri, 4500 yildan beri saqlanib qolgan yagona mo''jiza.",
    'The only surviving wonder of the ancient world.',
    'Единственное сохранившееся чудо древнего мира.'],
  ['EG', 'Luksor ibodatxonasi', 'Luxor Temple', 'Луксорский храм', 'ancient', 'Luksor', 25.6996, 32.6391, 4.8, 1050, 1, 0, '400 EGP', 'Luxor City, Egypt', '06:00 – 22:00', 'Kechqurun', 1, 28,
    "Nil bo'yidagi ulkan ibodatxona, kechki yoritilishda sehrli ko'rinadi.",
    'A massive temple on the Nile, magical when illuminated at night.',
    'Огромный храм на Ниле, волшебный вечером.'],
  ['EG', 'Sharm el-Shayx', 'Sharm El-Sheikh', 'Шарм-эль-Шейх', 'beach', 'Sharm el-Shayx', 27.9158, 34.33, 4.7, 1900, 1, 1, 'Bepul', 'Janubiy Sinay, Misr', '24/7', 'Butun yil', 0, 190,
    "Qizil dengizning marjon riflari va tiniq suvlari bilan mashhur kurort.",
    'Red Sea resort famous for coral reefs and crystal-clear water.',
    'Курорт Красного моря с коралловыми рифами.'],
  // India
  ['IN', 'Toj Mahal', 'Taj Mahal', 'Тадж-Махал', 'ancient', 'Agra', 27.1751, 78.0421, 4.9, 3500, 0, 0, '1100 INR', 'Agra, Uttar Pradesh', '06:00 – 18:30', 'Quyosh chiqishida', 1, 40,
    "Muhabbat ramzi bo'lgan oq marmar maqbara, dunyoning yangi yetti mo''jizasidan biri.",
    'A white marble mausoleum and symbol of love.',
    'Белый мраморный мавзолей, символ любви.'],
  ['IN', 'Amber qal’asi', 'Amber Fort', 'Форт Амбер', 'ancient', 'Jaypur', 26.9855, 75.8513, 4.7, 1200, 0, 0, '550 INR', 'Amer, Jaipur, Rajasthan', '08:00 – 17:30', 'Noyabr – fevral', 0, 30,
    "Tepalik ustidagi ulkan qal'a, oynali saroy va hovlilari bilan mashhur.",
    'A hilltop fort famous for its mirror palace and courtyards.',
    'Форт на холме со знаменитым зеркальным дворцом.'],
  ['IN', 'Goa plyajlari', 'Goa Beaches', 'Пляжи Гоа', 'beach', 'Goa', 15.2993, 74.124, 4.6, 2100, 1, 1, 'Bepul', 'Goa, India', '24/7', 'Noyabr – mart', 0, 200,
    "Palma daraxtlari, bo'sh qumlar va tungi bozorlari bilan mashhur qirg'oq.",
    'Palm-lined beaches, beach shacks and night markets.',
    'Пляжи с пальмами, бунгало и ночными рынками.'],
  // Greece
  ['GR', 'Akropol', 'Acropolis of Athens', 'Акрополь', 'ancient', 'Afina', 37.9715, 23.7257, 4.8, 2700, 0, 0, '20 €', 'Athens 105 58, Greece', '08:00 – 20:00', 'Bahor', 1, 45,
    "Partenon ibodatxonasi joylashgan qoyali tepalik, G'arb tsivilizatsiyasining beshigi.",
    'The rocky hill crowned by the Parthenon, cradle of Western civilisation.',
    'Скала с Парфеноном, колыбель западной цивилизации.'],
  ['GR', 'Santorini', 'Santorini', 'Санторини', 'beach', 'Santorini', 36.3932, 25.4615, 4.9, 2300, 1, 1, 'Bepul', 'Santorini, Cyclades', '24/7', 'May – oktabr', 1, 200,
    "Oq uylar, ko'k gumbazlar va dunyodagi eng chiroyli quyosh botishi.",
    'White houses, blue domes and the most famous sunset in the world.',
    'Белые дома, синие купола и самый красивый закат.'],
  ['GR', 'Meteora', 'Meteora Monasteries', 'Метеора', 'religious', 'Meteora', 39.7217, 21.6306, 4.8, 900, 0, 0, '3 €', 'Kalambaka, Greece', '09:00 – 17:00', 'Aprel – iyun', 0, 30,
    "Qoyalar cho'qqisida qurilgan monastirlar, dunyoda tengi yo'q manzara.",
    'Monasteries perched on rock pillars, a landscape unlike any other.',
    'Монастыри на вершинах скал.'],
  // Thailand
  ['TH', 'Katta saroy', 'Grand Palace', 'Большой дворец', 'landmark', 'Bangkok', 13.75, 100.4914, 4.7, 2000, 0, 0, '500 THB', 'Na Phra Lan Rd, Bangkok', '08:30 – 15:30', 'Ertalab', 1, 45,
    "Tailand qirollarining sobiq qarorgohi, oltin ibodatxonalar majmuasi.",
    'The former royal residence with golden temples.',
    'Бывшая резиденция тайских королей.'],
  ['TH', 'Phi Phi orollari', 'Phi Phi Islands', 'Острова Пхи-Пхи', 'beach', 'Krabi', 7.7407, 98.7784, 4.8, 1600, 1, 1, 'Bepul', 'Krabi Province, Thailand', '24/7', 'Noyabr – aprel', 1, 195,
    "Tiniq firuza suvlar, ohaktosh qoyalar va snorkeling uchun jannat.",
    'Turquoise water, limestone cliffs and world-class snorkelling.',
    'Бирюзовая вода, известняковые скалы и снорклинг.'],
  ['TH', 'Ayutthaya', 'Ayutthaya Historical Park', 'Аюттхая', 'ancient', 'Ayutthaya', 14.3532, 100.5689, 4.7, 800, 0, 0, '50 THB', 'Ayutthaya, Thailand', '08:00 – 18:00', 'Dekabr – fevral', 0, 25,
    "Sobiq poytaxt xarobalari: buddalar va qadimiy ibodatxonalar orasida velosipedda sayr.",
    'Ruins of the former capital, best explored by bicycle.',
    'Руины бывшей столицы, лучше всего исследовать на велосипеде.'],
  // UK
  ['GB', 'Big Ben', 'Big Ben', 'Биг-Бен', 'landmark', 'London', 51.5007, -0.1246, 4.7, 2900, 0, 1, 'Bepul', 'Westminster, London', '24/7 (tashqaridan)', 'Quyosh botishida', 1, 40,
    "Vestminster saroyi minorasi, Londonning eng tanilgan belgisi.",
    'The clock tower of Westminster, the most recognisable symbol of London.',
    'Часовая башня Вестминстера, символ Лондона.'],
  ['GB', 'Britaniya muzeyi', 'British Museum', 'Британский музей', 'museum', 'London', 51.5194, -0.127, 4.8, 2400, 0, 1, 'Bepul', 'Great Russell St, London', '10:00 – 17:00', 'Ish kunlari', 1, 210,
    "Insoniyat tarixining 8 milliondan ortiq asari, jumladan Rozetta toshi.",
    'Eight million artefacts of human history, including the Rosetta Stone.',
    'Восемь миллионов артефактов истории человечества.'],
  ['GB', 'Stounhenj', 'Stonehenge', 'Стоунхендж', 'ancient', 'Solsberi', 51.1789, -1.8262, 4.5, 1300, 0, 0, '25 £', 'Salisbury SP4 7DE, UK', '09:30 – 17:00', 'Bahor', 0, 60,
    "4000 yildan ortiq tarixga ega sirli tosh halqa.",
    'A mysterious stone circle over 4000 years old.',
    'Загадочный каменный круг возрастом более 4000 лет.'],
  // Germany
  ['DE', 'Brandenburger darvozasi', 'Brandenburg Gate', 'Бранденбургские ворота', 'landmark', 'Berlin', 52.5163, 13.3777, 4.7, 1900, 1, 1, 'Bepul', 'Pariser Platz, Berlin', '24/7', 'Kechqurun', 1, 45,
    "Berlinning ramzi va Germaniya birligining timsoli.",
    'The symbol of Berlin and German reunification.',
    'Символ Берлина и объединения Германии.'],
  ['DE', 'Neyşvanşteyn qal’asi', 'Neuschwanstein Castle', 'Замок Нойшванштайн', 'ancient', 'Füssen', 47.5576, 10.7498, 4.8, 1500, 0, 0, '21 €', 'Neuschwansteinstraße 20, Schwangau', '09:00 – 18:00', 'May – oktabr', 1, 20,
    "Disney qal'asiga ilhom bergan ertak qal'asi, Alp tog'lari bag'rida.",
    'The fairy-tale castle that inspired Disney, set in the Alps.',
    'Сказочный замок, вдохновивший Disney.'],
  ['DE', 'Kyoln sobori', 'Cologne Cathedral', 'Кёльнский собор', 'religious', 'Kyoln', 50.9413, 6.9583, 4.7, 1400, 0, 0, '6 € (minora)', 'Domkloster 4, Köln', '06:00 – 20:00', 'Ertalab', 0, 50,
    "632 yil davomida qurilgan gotika sobori, YuNESKO merosi.",
    'A Gothic cathedral built over 600 years, a UNESCO site.',
    'Готический собор, строившийся более 600 лет.'],
  // Brazil
  ['BR', 'Masih haykali', 'Christ the Redeemer', 'Статуя Христа', 'landmark', 'Rio-de-Janeyro', -22.9519, -43.2105, 4.8, 2600, 0, 0, '30 $', 'Parque Nacional da Tijuca, Rio', '08:00 – 19:00', 'Ertalab', 1, 30,
    "Korkovado tog'i cho'qqisidagi 38 metrlik haykal, Rio ramzi.",
    "The 38-metre statue atop Corcovado mountain, symbol of Rio.",
    '38-метровая статуя на горе Корковаду.'],
  ['BR', 'Amazonka', 'Amazon Rainforest', 'Амазония', 'nature', 'Manaus', -3.4653, -62.2159, 4.9, 1100, 1, 0, 'Tur narxi', 'Amazonas, Brazil', '24/7', 'Iyun – noyabr', 1, 140,
    "Sayyoradagi eng katta tropik o'rmon va biologik xilma-xillik markazi.",
    'The largest rainforest on Earth and a biodiversity hotspot.',
    'Крупнейший тропический лес планеты.'],
  ['BR', 'Iguazu sharsharasi', 'Iguazu Falls', 'Водопады Игуасу', 'nature', 'Foz do Iguaçu', -25.6953, -54.4367, 4.9, 1700, 1, 0, '90 BRL', 'Paraná, Brazil', '09:00 – 17:00', 'Avgust – noyabr', 1, 190,
    "275 ta sharsharadan iborat ulkan tizim, kamalak va momaqaldiroq ovozi bilan.",
    '275 waterfalls thundering through the jungle.',
    '275 водопадов в джунглях.'],
  // Peru
  ['PE', 'Machu Pikchu', 'Machu Picchu', 'Мачу-Пикчу', 'ancient', 'Kusko', -13.1631, -72.545, 4.9, 3400, 0, 0, '152 PEN', 'Machupicchu District, Peru', '06:00 – 17:00', 'May – sentabr', 1, 130,
    "Inklar imperiyasining yo'qolgan shahri, And tog'laridagi eng mashhur xaroba.",
    "The lost city of the Incas high in the Andes.",
    'Затерянный город инков в Андах.'],
  ['PE', 'Nazca chiziqlari', 'Nazca Lines', 'Линии Наски', 'ancient', 'Nazca', -14.739, -75.13, 4.6, 800, 0, 0, '80 $ (parvoz)', 'Nazca Desert, Peru', '08:00 – 17:00', 'Ertalab', 0, 35,
    "Cho'lda saqlanib qolgan ulkan geogliflar, faqat havodan ko'rinadi.",
    'Giant geoglyphs in the desert, visible only from the air.',
    'Гигантские геоглифы в пустыне, видные только с воздуха.'],
  ['PE', 'Titikaka ko‘li', 'Lake Titicaca', 'Озеро Титикака', 'nature', 'Puno', -15.8402, -69.335, 4.7, 900, 1, 1, 'Bepul', 'Puno, Peru', '24/7', 'Aprel – oktabr', 0, 205,
    "Dunyodagi eng baland kema qatnaydigan ko'l, suzuvchi qamish orollari bilan mashhur.",
    "The world's highest navigable lake, famous for floating reed islands.",
    'Самое высокогорное судоходное озеро мира.']
];

const SERVICE_CITIES = {
  Toshkent: {
    center: [41.3111, 69.2797], country: 'UZ',
    items: [
      ["Navro'z supermarket", 'shop', 0.006, -0.004, "Amir Temur shoh ko'chasi 15", '+998 71 200 10 01', '08:00 – 23:00', 2, 4.4, 0],
      ['Hotel Uzbekistan', 'hotel', 0.001, 0.002, "Mirzo Ulug'bek shoh ko'chasi 45", '+998 71 200 10 02', '24/7', 3, 4.5, 1],
      ['Osh Markazi', 'restaurant', -0.004, 0.005, "Shota Rustaveli 12", '+998 71 200 10 03', '10:00 – 22:00', 1, 4.7, 0],
      ['Uzbekneftgaz 24', 'gas', 0.012, 0.008, "Bunyodkor shoh ko'chasi 3", '+998 71 200 10 04', '24/7', 1, 4.1, 1],
      ['Dori-Darmon 24', 'pharmacy', -0.008, -0.003, "Labzak ko'chasi 8", '+998 71 200 10 05', '24/7', 1, 4.6, 1],
      ['Respublika shifoxonasi', 'hospital', 0.009, 0.011, "Chilonzor 2-mavze", '+998 71 200 10 06', '24/7', 2, 4.4, 1],
      ['Agrobank ATM', 'bank', -0.003, 0.006, "Amir Temur shoh ko'chasi 22", '+998 71 200 10 07', '24/7', 1, 4.2, 1],
      ['Tashkent City parking', 'parking', 0.005, 0.009, "Islom Karimov ko'chasi", '+998 71 200 10 08', '24/7', 2, 4.0, 1],
      ['Islom Karimov aeroporti', 'airport', 0.021, 0.013, "Airport ko'chasi 1", '+998 71 200 10 09', '24/7', 2, 4.3, 1],
      ['Kosmonavtlar metro bekati', 'station', -0.006, 0.001, "Kosmonavtlar bekati", '+998 71 200 10 10', '06:00 – 00:00', 1, 4.6, 0],
      ['Tashkent City Wi-Fi', 'wifi', 0.004, 0.007, "Tashkent City bog'i", '—', '24/7', 1, 4.0, 1],
      ['Uzbekistan Travel Guide', 'tour', -0.002, -0.006, "Amir Temur shoh ko'chasi 18", '+998 71 200 10 12', '09:00 – 19:00', 2, 4.8, 0]
    ]
  },
  Samarqand: {
    center: [39.6542, 66.9597], country: 'UZ',
    items: [
      ['Siab bozori', 'shop', 0.004, 0.003, "Siab bozori, Samarqand", '+998 66 200 20 01', '07:00 – 19:00', 1, 4.6, 0],
      ['Registon Plaza Hotel', 'hotel', 0.002, 0.005, "Registon ko'chasi 12", '+998 66 200 20 02', '24/7', 3, 4.7, 1],
      ['Samarqand oshxonasi', 'restaurant', -0.003, 0.002, "Bibixonim ko'chasi 7", '+998 66 200 20 03', '10:00 – 22:00', 1, 4.8, 0],
      ['UZ Gas Samarqand', 'gas', 0.009, -0.006, "Gagarin ko'chasi 40", '+998 66 200 20 04', '24/7', 1, 4.0, 1],
      ['Dorixona 24', 'pharmacy', -0.005, 0.004, "Registon ko'chasi 3", '+998 66 200 20 05', '24/7', 1, 4.5, 1],
      ['Samarqand viloyat shifoxonasi', 'hospital', 0.007, -0.002, "Buyuk ipak yo'li 55", '+998 66 200 20 06', '24/7', 2, 4.3, 1],
      ['Hamkorbank', 'bank', -0.001, -0.004, "Amir Temur ko'chasi 9", '+998 66 200 20 07', '09:00 – 18:00', 1, 4.2, 0],
      ['Registon parking', 'parking', 0.003, 0.006, "Registon maydoni", '+998 66 200 20 08', '07:00 – 22:00', 1, 4.1, 0],
      ['Samarqand aeroporti', 'airport', 0.018, 0.012, "Samarqand xalqaro aeroporti", '+998 66 200 20 09', '24/7', 2, 4.2, 1],
      ['Samarqand vokzali', 'station', -0.011, 0.007, "Temiryo'l vokzali", '+998 66 200 20 10', '24/7', 1, 4.3, 1],
      ['Registon Wi-Fi', 'wifi', 0.002, 0.004, "Registon maydoni", '—', '08:00 – 20:00', 1, 3.9, 0],
      ['Silk Road Guides', 'tour', -0.002, 0.001, "Registon ko'chasi 5", '+998 66 200 20 12', '08:00 – 20:00', 2, 4.8, 0]
    ]
  },
  Parij: {
    center: [48.8566, 2.3522], country: 'FR',
    items: [
      ['Carrefour City', 'shop', 0.003, -0.002, 'Rue de Rivoli 45, Paris', '+33 1 40 00 10 01', '07:00 – 23:00', 2, 4.2, 0],
      ['Hotel Lumière', 'hotel', -0.002, 0.003, 'Rue de Seine 12, Paris', '+33 1 40 00 10 02', '24/7', 3, 4.6, 1],
      ['Le Petit Bistro', 'restaurant', 0.001, -0.004, 'Rue Saint-Denis 8, Paris', '+33 1 40 00 10 03', '11:00 – 23:00', 2, 4.7, 0],
      ['TotalEnergies', 'gas', 0.011, 0.009, 'Boulevard Périphérique, Paris', '+33 1 40 00 10 04', '24/7', 2, 4.0, 1],
      ['Pharmacie de la Gare', 'pharmacy', -0.006, 0.002, 'Rue de Lyon 22, Paris', '+33 1 40 00 10 05', '08:00 – 22:00', 2, 4.5, 0],
      ['Hôpital Saint-Louis', 'hospital', 0.008, 0.012, 'Avenue Claude Vellefaux, Paris', '+33 1 40 00 10 06', '24/7', 3, 4.4, 1],
      ['BNP Paribas', 'bank', 0.002, 0.005, 'Boulevard Haussmann 30, Paris', '+33 1 40 00 10 07', '09:00 – 18:00', 2, 4.1, 0],
      ['Parking Louvre', 'parking', -0.003, 0.004, 'Quai du Louvre, Paris', '+33 1 40 00 10 08', '24/7', 3, 4.0, 1],
      ['Paris CDG Aeroport', 'airport', 0.045, 0.055, 'Roissy-en-France', '+33 1 40 00 10 09', '24/7', 3, 4.3, 1],
      ['Gare du Nord', 'station', 0.012, 0.008, 'Rue de Dunkerque, Paris', '+33 1 40 00 10 10', '24/7', 2, 4.2, 1],
      ['Paris Free Wi-Fi', 'wifi', 0.001, 0.002, 'Place de la République, Paris', '—', '24/7', 1, 3.8, 1],
      ['Paris Walks', 'tour', -0.004, 0.006, 'Rue de la Paix 5, Paris', '+33 1 40 00 10 12', '09:00 – 18:00', 3, 4.8, 0]
    ]
  },
  Istanbul: {
    center: [41.0082, 28.9784], country: 'TR',
    items: [
      ['Migros', 'shop', -0.003, 0.004, 'Alemdar Mah., Istanbul', '+90 212 400 10 01', '08:00 – 23:00', 2, 4.3, 0],
      ['Hotel Sultanahmet', 'hotel', 0.002, 0.005, 'Sultanahmet, Istanbul', '+90 212 400 10 02', '24/7', 3, 4.6, 1],
      ['Kebab House', 'restaurant', -0.004, 0.002, 'Divanyolu Cd. 18, Istanbul', '+90 212 400 10 03', '10:00 – 23:00', 1, 4.7, 0],
      ['Petrol Ofisi', 'gas', 0.012, -0.008, 'Kennedy Cd., Istanbul', '+90 212 400 10 04', '24/7', 2, 4.1, 1],
      ['Eczane 24', 'pharmacy', 0.003, -0.003, 'Alemdar Mah. 22, Istanbul', '+90 212 400 10 05', '24/7', 1, 4.5, 1],
      ['Acıbadem Hospital', 'hospital', 0.009, 0.013, 'Fener, Istanbul', '+90 212 400 10 06', '24/7', 3, 4.5, 1],
      ['Ziraat Bankası', 'bank', -0.002, 0.006, 'Cağaloğlu, Istanbul', '+90 212 400 10 07', '09:00 – 17:30', 1, 4.2, 0],
      ['Kapalıçarşı Parking', 'parking', 0.001, -0.005, 'Grand Bazaar, Istanbul', '+90 212 400 10 08', '08:00 – 21:00', 2, 4.0, 0],
      ['Istanbul Airport', 'airport', 0.085, 0.045, 'Arnavutköy, Istanbul', '+90 212 400 10 09', '24/7', 3, 4.4, 1],
      ['Sirkeci Station', 'station', 0.004, 0.007, 'Sirkeci, Istanbul', '+90 212 400 10 10', '05:00 – 00:00', 1, 4.3, 0],
      ['Istanbul Wi-Fi', 'wifi', 0.002, 0.003, 'Sultanahmet Meydanı', '—', '24/7', 1, 3.9, 1],
      ['Bosphorus Tours', 'tour', -0.001, 0.004, 'Eminönü Pier, Istanbul', '+90 212 400 10 12', '09:00 – 20:00', 2, 4.8, 0]
    ]
  },
  Dubay: {
    center: [25.2048, 55.2708], country: 'AE',
    items: [
      ['Spinneys', 'shop', 0.004, 0.002, 'Downtown Dubai', '+971 4 300 10 01', '08:00 – 00:00', 2, 4.5, 0],
      ['Atlantis The Palm', 'hotel', 0.018, -0.021, 'Palm Jumeirah, Dubai', '+971 4 300 10 02', '24/7', 4, 4.8, 1],
      ['Al Fanar Restaurant', 'restaurant', 0.003, 0.005, 'Dubai Festival City', '+971 4 300 10 03', '11:00 – 23:00', 2, 4.6, 0],
      ['ADNOC Station', 'gas', 0.011, 0.009, 'Sheikh Zayed Rd, Dubai', '+971 4 300 10 04', '24/7', 2, 4.4, 1],
      ['Aster Pharmacy', 'pharmacy', -0.003, 0.004, 'Business Bay, Dubai', '+971 4 300 10 05', '24/7', 2, 4.5, 1],
      ['Mediclinic City Hospital', 'hospital', 0.007, 0.011, 'Dubai Healthcare City', '+971 4 300 10 06', '24/7', 3, 4.6, 1],
      ['Emirates NBD', 'bank', 0.002, -0.003, 'Sheikh Zayed Rd, Dubai', '+971 4 300 10 07', '08:00 – 20:00', 2, 4.3, 0],
      ['Dubai Mall Parking', 'parking', 0.001, 0.006, 'Dubai Mall, Dubai', '+971 4 300 10 08', '24/7', 2, 4.1, 1],
      ['Dubai International Airport', 'airport', 0.035, 0.045, 'Garhoud, Dubai', '+971 4 300 10 09', '24/7', 3, 4.5, 1],
      ['Burj Khalifa Metro', 'station', 0.002, 0.004, 'Burj Khalifa/Dubai Mall Station', '+971 4 300 10 10', '05:30 – 00:00', 1, 4.6, 0],
      ['Dubai Free Wi-Fi', 'wifi', 0.001, 0.003, "Downtown Dubai", '—', '24/7', 1, 4.2, 1],
      ['Desert Safari Co.', 'tour', -0.006, 0.012, 'Al Qusais, Dubai', '+971 4 300 10 12', '09:00 – 21:00', 3, 4.8, 0]
    ]
  },
  Tokio: {
    center: [35.6762, 139.6503], country: 'JP',
    items: [
      ['7-Eleven Shibuya', 'shop', -0.002, 0.003, '1-2 Shibuya, Tokyo', '+81 3 6000 10 01', '24/7', 2, 4.5, 1],
      ['Park Hyatt Tokyo', 'hotel', 0.004, -0.006, '3-7-1-2 Nishi Shinjuku', '+81 3 6000 10 02', '24/7', 4, 4.8, 1],
      ['Ichiran Ramen', 'restaurant', -0.005, 0.002, '1-22-7 Jinnan, Shibuya', '+81 3 6000 10 03', '10:00 – 23:00', 1, 4.7, 0],
      ['ENEOS Station', 'gas', 0.008, 0.009, '2-3 Yoyogi, Shibuya', '+81 3 6000 10 04', '24/7', 2, 4.2, 1],
      ['Matsumoto Kiyoshi', 'pharmacy', 0.002, -0.002, 'Shibuya Center-gai', '+81 3 6000 10 05', '09:00 – 22:00', 1, 4.5, 0],
      ['Tokyo Medical Center', 'hospital', 0.007, 0.008, '2-5-1 Yoyogi, Shibuya', '+81 3 6000 10 06', '24/7', 3, 4.5, 1],
      ['MUFG Bank', 'bank', -0.001, 0.004, '1-1 Shibuya, Tokyo', '+81 3 6000 10 07', '09:00 – 15:00', 2, 4.2, 0],
      ['Shibuya Parking', 'parking', 0.001, 0.001, 'Shibuya Scramble Square', '+81 3 6000 10 08', '24/7', 3, 4.0, 1],
      ['Haneda Airport', 'airport', 0.012, 0.058, 'Haneda, Ota City', '+81 3 6000 10 09', '24/7', 3, 4.6, 1],
      ['Shinjuku Station', 'station', 0.005, -0.007, 'Shinjuku, Tokyo', '+81 3 6000 10 10', '05:00 – 01:00', 1, 4.5, 0],
      ['Tokyo Free Wi-Fi', 'wifi', 0.002, 0.001, 'Shibuya Crossing', '—', '24/7', 1, 4.1, 1],
      ['Tokyo Local Guides', 'tour', -0.003, -0.002, 'Harajuku, Tokyo', '+81 3 6000 10 12', '09:00 – 19:00', 3, 4.8, 0]
    ]
  }
};

const PHRASES = [
  ['greeting', 'Salom!', 'Здравствуйте!', 'Hello!'],
  ['greeting', 'Rahmat!', 'Спасибо!', 'Thank you!'],
  ['greeting', 'Kechirasiz…', 'Извините…', 'Excuse me…'],
  ['greeting', 'Inglizcha gapirasizmi?', 'Вы говорите по-английски?', 'Do you speak English?'],
  ['greeting', 'Xayr!', 'До свидания!', 'Goodbye!'],
  ['transport', 'Metro bekati qayerda?', 'Где станция метро?', 'Where is the metro station?'],
  ['transport', 'Aeroportga qancha turadi?', 'Сколько стоит до аэропорта?', 'How much is it to the airport?'],
  ['transport', 'Bu avtobus markazga boradimi?', 'Этот автобус идёт в центр?', 'Does this bus go to the centre?'],
  ['transport', 'Menga taksi chaqiring, iltimos.', 'Вызовите мне такси, пожалуйста.', 'Please call me a taxi.'],
  ['hotel', 'Men xona bron qilganman.', 'Я забронировал номер.', 'I have a room reservation.'],
  ['hotel', 'Wi-Fi paroli nima?', 'Какой пароль от Wi-Fi?', 'What is the Wi-Fi password?'],
  ['hotel', 'Ertalabki nonushta soat nechada?', 'Во сколько завтрак?', 'What time is breakfast?'],
  ['hotel', 'Xonamni almashtirsam bo‘ladimi?', 'Можно поменять номер?', 'Can I change my room?'],
  ['food', 'Hisobni keltiring, iltimos.', 'Принесите счёт, пожалуйста.', 'Could I have the bill, please?'],
  ['food', 'Vegetarian taom bormi?', 'Есть вегетарианское блюдо?', 'Do you have a vegetarian dish?'],
  ['food', 'Bu juda mazali!', 'Это очень вкусно!', 'This is delicious!'],
  ['food', 'Menga bir stakan suv, iltimos.', 'Мне стакан воды, пожалуйста.', 'A glass of water, please.'],
  ['emergency', 'Yordam bering!', 'Помогите!', 'Help!'],
  ['emergency', 'Politsiyani chaqiring!', 'Вызовите полицию!', 'Call the police!'],
  ['emergency', 'Menga shifokor kerak.', 'Мне нужен врач.', 'I need a doctor.'],
  ['emergency', 'Men yo‘limni yo‘qotdim.', 'Я заблудился.', 'I am lost.'],
  ['shopping', 'Bu qancha turadi?', 'Сколько это стоит?', 'How much is this?'],
  ['shopping', 'Karta bilan to‘lasam bo‘ladimi?', 'Можно оплатить картой?', 'Can I pay by card?'],
  ['shopping', 'Chegirma bormi?', 'Есть скидка?', 'Is there a discount?'],
  ['shopping', 'Buni o‘rash mumkinmi?', 'Можно это упаковать?', 'Could you wrap this?']
];

const SAFETY = {
  UZ: ['102', '103', '101', '112', "Toshkentdagi elchixonalar: Amir Temur shoh ko'chasi 15. Pasportingiz nusxasini o'zingiz bilan olib yuring.", 'Embassies are located along Amir Temur Avenue. Carry a copy of your passport.'],
  TR: ['112', '112', '112', '112', '112 — barcha favqulodda xizmatlar uchun yagona raqam.', '112 is the single emergency number for all services.'],
  FR: ['17', '15', '18', '112', 'Parijda politsiya va elchixonalar markazda joylashgan. 112 — umumiy raqam.', 'Dial 112 for any emergency. Police 17, ambulance 15, fire 18.'],
  IT: ['113', '118', '115', '112', '112 — yagona favqulodda raqam, ingliz tilida xizmat ko‘rsatiladi.', 'Dial 112 for all emergencies.'],
  ES: ['091', '061', '080', '112', '112 — yagona favqulodda raqam.', 'Dial 112 for all emergencies.'],
  AE: ['999', '998', '997', '999', 'Turistlar uchun 800 4438 raqami orqali yordam olish mumkin.', 'Tourist help line: 800 4438.'],
  US: ['911', '911', '911', '911', '911 — politsiya, tez yordam va yong‘in uchun yagona raqam.', 'Dial 911 for police, ambulance and fire.'],
  JP: ['110', '119', '119', '110', '110 — politsiya, 119 — tez yordam va yong‘in.', 'Police 110, ambulance and fire 119.'],
  EG: ['122', '123', '180', '122', '122 — turist politsiyasi bilan ham bog‘lanish mumkin.', 'Tourist police: 122.'],
  IN: ['100', '108', '101', '112', '112 — yagona favqulodda raqam.', 'Dial 112 for all emergencies.'],
  GR: ['100', '166', '199', '112', '112 — yagona favqulodda raqam.', 'Dial 112 for all emergencies.'],
  TH: ['191', '1669', '199', '191', 'Turist politsiyasi: 1155 (ingliz tilida).', 'Tourist police: 1155.'],
  GB: ['999', '999', '999', '999', '999 yoki 112 — favqulodda raqamlar.', 'Dial 999 or 112.'],
  DE: ['110', '112', '112', '112', '110 — politsiya, 112 — tez yordam va yong‘in.', 'Police 110, ambulance and fire 112.'],
  BR: ['190', '192', '193', '190', '190 — politsiya, 192 — tez yordam.', 'Police 190, ambulance 192.'],
  PE: ['105', '106', '116', '105', 'Turistlar uchun 105 raqami orqali politsiyaga murojaat qiling.', 'Tourist police: 105.']
};

const CURRENCIES = [
  ['USD', 'AQSh dollari', '$', 1],
  ['EUR', 'Yevro', '€', 1.08],
  ['GBP', 'Britaniya funti', '£', 1.27],
  ['JPY', 'Yaponiya iyenasi', '¥', 0.0064],
  ['UZS', "O'zbek so'mi", 'so‘m', 0.000079],
  ['TRY', 'Turk lirasi', '₺', 0.029],
  ['AED', 'BAA dirhami', 'د.إ', 0.272],
  ['EGP', 'Misr funti', 'E£', 0.02],
  ['INR', 'Hind rupiyasi', '₹', 0.012],
  ['THB', 'Tay bati', '฿', 0.028],
  ['BRL', 'Braziliya reali', 'R$', 0.18],
  ['PEN', 'Peru soli', 'S/', 0.27],
  ['CNY', 'Xitoy yuani', '¥', 0.14],
  ['KRW', 'Koreya voni', '₩', 0.00072],
  ['RUB', 'Rossiya rubli', '₽', 0.011],
  ['KZT', 'Qozog‘iston tengesi', '₸', 0.002],
  ['KGS', 'Qirg‘iz somi', 'с', 0.0115]
];

const USERS = [
  ['Aziz Karimov', 'demo@travel.uz', 'demo1234', '#168b83'],
  ['Lola Yusupova', 'lola@travel.uz', 'lola1234', '#d94b86'],
  ['Marco Rossi', 'marco@travel.uz', 'marco1234', '#c18a27'],
  ['Aiko Tanaka', 'aiko@travel.uz', 'aiko1234', '#6366f1'],
  ['Omar Haddad', 'omar@travel.uz', 'omar1234', '#0ea5e9']
];

export function seedIfNeeded(force = false) {
  if (!force && getMeta('seeded') === '1') return false;

  db.exec('BEGIN');
  try {
    for (const t of ['post_likes', 'posts', 'reviews', 'favorites', 'expenses', 'trip_items', 'trips',
      'sessions', 'safety', 'phrases', 'currencies', 'services', 'places', 'countries', 'users', 'meta']) {
      db.exec(`DELETE FROM ${t}`);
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
        description_uz, description_en, description_ru)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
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
          `${name} — ${city} shahridagi ${category} xizmati.`);
      }
    }

    const insPhrase = db.prepare('INSERT INTO phrases (category, uz, ru, en) VALUES (?,?,?,?)');
    for (const p of PHRASES) insPhrase.run(...p);

    const insSafety = db.prepare(`INSERT INTO safety (country_id, police, ambulance, fire, general, embassy_note_uz, embassy_note_en)
      VALUES (?,?,?,?,?,?,?)`);
    for (const [code, s] of Object.entries(SAFETY)) insSafety.run(countryIds[code], ...s);

    const insCurrency = db.prepare('INSERT INTO currencies (code, name, symbol, rate_usd) VALUES (?,?,?,?)');
    for (const c of CURRENCIES) insCurrency.run(...c);

    const insUser = db.prepare(`INSERT INTO users (name, email, password_hash, avatar_color)
      VALUES (?,?,?,?)`);
    const userIds = [];
    for (const [name, email, pass, color] of USERS) {
      const r = insUser.run(name, email, hashPassword(pass), color);
      userIds.push(Number(r.lastInsertRowid));
    }

    // Community posts
    const insPost = db.prepare('INSERT INTO posts (user_id, place_id, text) VALUES (?,?,?)');
    const posts = [
      [1, placeIds['Registon'], "Registonda quyosh botishini ko‘rish — umrimdagi eng go‘zal manzara. Ertalab erta borishni maslahat beraman, odam kam bo‘ladi."],
      [2, placeIds['Eyfel minorasi'], "Parijga kuzda keldim, havo salqin va sayyohlar kamroq. Kechqurun minoraning yorug‘lik shousi albatta ko‘rishga arziydi! ✨"],
      [3, placeIds['Kappadokiya'], "Kappadokiyada havo shari — 5:30 da uchish. Sovuq bo‘ladi, qalin kiyim oling. Manzara so‘z bilan ta’riflanmaydi."],
      [4, placeIds['Fushimi Inari'], "Fushimi Inari tunda ham ochiq va juda sokin. Fenerlar yonib, butunlay boshqa atmosfera bo‘ladi."],
      [5, placeIds['Burj Khalifa'], "Burj Khalifaga quyosh botishidan 1 soat oldin chiqing — kunduzgi va tungi shaharni birga ko‘rasiz."],
      [2, placeIds['Machu Pikchu'], "Machu Pikchuga poyezd bilan borish eng qulay. Chiptani 2 oy oldin bron qilish kerak, aks holda qolmaydi."]
    ];
    for (const p of posts) insPost.run(userIds[p[0] - 1], p[1], p[2]);

    const insLike = db.prepare('INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?,?)');
    insLike.run(1, 2); insLike.run(1, 3); insLike.run(1, 4);
    insLike.run(2, 1); insLike.run(2, 5);
    insLike.run(3, 1); insLike.run(3, 2); insLike.run(3, 5);
    insLike.run(4, 1);
    insLike.run(5, 1); insLike.run(5, 4);

    const insReview = db.prepare('INSERT INTO reviews (user_id, place_id, rating, text) VALUES (?,?,?,?)');
    const reviews = [
      [2, placeIds['Registon'], 5, "Sharq me’morchiligining eng go‘zal namunasi. Kechqurun yoritilganda ajoyib."],
      [3, placeIds['Registon'], 5, "Bir soat ham kam. Har bir madrasa ichida muzey bor."],
      [1, placeIds['Eyfel minorasi'], 5, "Kutish navbati uzun, lekin arziydi. Chiptani oldindan oling."],
      [4, placeIds['Eyfel minorasi'], 4, "Kechqurun yorug‘lik shousi — bepul va eng chiroyli qismi."],
      [2, placeIds['Luvr muzeyi'], 5, "Bir kunda hammasini ko‘rish imkonsiz. Eng mashhur asarlar uchun 3 soat ajrating."],
      [1, placeIds['Kappadokiya'], 5, "Havo shari parvozi hayotimdagi eng yaxshi tajriba."],
      [5, placeIds['Kolizey'], 4, "Ertalab erta borish kerak, tushda juda issiq va olomon."],
      [2, placeIds['Toj Mahal'], 5, "Tongda quyosh chiqishida eng chiroyli. Oyoq kiyimni yechish kerak."],
      [3, placeIds['Fushimi Inari'], 5, "Tongning 6 da deyarli hech kim yo‘q. Fotosurat uchun ideal."],
      [4, placeIds['Santorini'], 5, "Oia shahrida quyosh botishi — dunyodagi eng go‘zal manzara."]
    ];
    for (const r of reviews) insReview.run(userIds[r[0] - 1], r[1], r[2], r[3]);

    // Refresh rating stats
    db.exec(`
      UPDATE places SET
        rating = ROUND((rating * reviews_count + COALESCE((SELECT SUM(rating) FROM reviews WHERE place_id = places.id), 0)) /
          (reviews_count + COALESCE((SELECT COUNT(*) FROM reviews WHERE place_id = places.id), 0)), 1),
        reviews_count = reviews_count + COALESCE((SELECT COUNT(*) FROM reviews WHERE place_id = places.id), 0)
    `);

    // Demo trips
    const insTrip = db.prepare(`INSERT INTO trips (user_id, title, country, city, start_date, end_date, notes)
      VALUES (?,?,?,?,?,?,?)`);
    const t1 = Number(insTrip.run(userIds[0], 'Samarqand va Buxoro', "O'zbekiston", 'Samarqand',
      '2026-03-14', '2026-03-15', 'Registon va Buxoro Ark qal’asi. Kechqurun milliy taom.').lastInsertRowid);
    const t2 = Number(insTrip.run(userIds[0], 'Parij orzusi', 'Fransiya', 'Parij',
      '2026-06-02', '2026-06-06', 'Eyfel, Luvr va Mon-Sen-Mishel. 5 kun.').lastInsertRowid);

    const insItem = db.prepare('INSERT INTO trip_items (trip_id, place_id, day, note, position) VALUES (?,?,?,?,?)');
    insItem.run(t1, placeIds['Registon'], 1, 'Ertalab 9:00 da', 1);
    insItem.run(t1, placeIds["Buxoro Ark qal'asi"], 2, 'Sovg‘alar uchun', 1);
    insItem.run(t2, placeIds['Eyfel minorasi'], 1, 'Quyosh botishi', 1);
    insItem.run(t2, placeIds['Luvr muzeyi'], 2, 'Chipta 10:00', 1);
    insItem.run(t2, placeIds['Mon-Sen-Mishel'], 3, 'Butun kun', 1);

    const insFav = db.prepare('INSERT OR IGNORE INTO favorites (user_id, place_id) VALUES (?,?)');
    insFav.run(userIds[0], placeIds['Eyfel minorasi']);
    insFav.run(userIds[0], placeIds['Registon']);
    insFav.run(userIds[0], placeIds['Burj Khalifa']);

    const insExpense = db.prepare(`INSERT INTO expenses (user_id, trip_id, category, amount, currency, note, date)
      VALUES (?,?,?,?,?,?,?)`);
    const exps = [
      [t1, 'hotel', 120, 'USD', 'Registon plaza 1 kecha', '2026-03-14'],
      [t1, 'food', 45, 'USD', 'Milliy taomlar', '2026-03-14'],
      [t1, 'transport', 18, 'USD', 'Afrosiyob chiptasi', '2026-03-14'],
      [t1, 'tickets', 30, 'USD', 'Muzey chiptalari', '2026-03-15'],
      [t1, 'shopping', 60, 'USD', 'Sovg‘alar', '2026-03-15'],
      [t2, 'hotel', 480, 'EUR', 'Hotel Lumière 4 kecha', '2026-06-02'],
      [t2, 'transport', 95, 'EUR', 'Aeroport transferi', '2026-06-02']
    ];
    for (const [trip, cat, amt, cur, note, date] of exps) {
      insExpense.run(userIds[0], trip, cat, amt, cur, note, date);
    }

    setMeta('seeded', '1');
    setMeta('seed_version', '1');
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const force = process.argv.includes('--force');
  console.log(seedIfNeeded(force) ? '✅ Database seeded' : 'ℹ️ Database already seeded (use --force to reseed)');
}
