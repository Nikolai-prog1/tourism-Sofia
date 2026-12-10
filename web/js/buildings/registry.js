// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     При манастирите извън кадастъра rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js; манастирите са
// buildMonastery(footprint, spec) от monastery-kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js'), // Национален дворец на културата (и 'koncertni_zali:5')
  't:1311': () => import('./boyana.js'), // Боянска църква
  'manastiri:0': () => import('./monastery-bistritsa.js'),
  'manastiri:1': () => import('./monastery-buhovo.js'),
  'manastiri:2': () => import('./monastery-divotino.js'),
  'manastiri:3': () => import('./monastery-dragalevtsi.js'),
  'manastiri:4': () => import('./monastery-german.js'),
  'manastiri:5': () => import('./monastery-gorna-banya.js'),
  'manastiri:6': () => import('./monastery-gorni-bogrov.js'),
  'manastiri:7': () => import('./monastery-kladnitsa.js'),
  'manastiri:8': () => import('./monastery-kokalyane.js'),
  'manastiri:9': () => import('./monastery-kremikovtsi.js'),
  'manastiri:10': () => import('./monastery-kurilo.js'),
  'manastiri:11': () => import('./monastery-lozen.js'),
  'manastiri:12': () => import('./monastery-obradovtsi.js'),
  'manastiri:13': () => import('./monastery-podgumer.js'),
  'manastiri:14': () => import('./monastery-seslavtsi.js'),
  'manastiri:15': () => import('./monastery-zemen.js'),
  'arhitektura:14': () => import('./architects-house.js'),
  'arhitektura:27': () => import('./synod-palace.js'),
  'arhitektura:18': () => import('./parliament.js'), // Народно събрание
  'arhitektura:12': () => import('./academy.js'), // БАН
  'arhitektura:11': () => import('./library.js'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js'), // БНБ
  'arhitektura:28': () => import('./palace.js'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js'), // Съдебна палата
  'arhitektura:9': () => import('./university.js'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js'), // Партиен дом
  'arhitektura:17': () => import('./theology.js'), // Богословски факултет
  'arhitektura:29': () => import('./seminary.js'), // Духовна семинария
  'arhitektura:23': () => import('./drawing-school.js'), // Държавно рисувално училище
  'muzei:16': () => import('./nim.js'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js'), // ЦУМ
  'arhitektura:15': () => import('./halls.js'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js'), // Софийска опера и балет
  'arhitektura:1': () => import('./hotel-bulgaria.js'), // Хотел и зала „България“ (и 'koncertni_zali:2')
  'arhitektura:5': () => import('./slavyanska-beseda.js'), // „Славянска беседа“
  'arhitektura:2': () => import('./buyuk-mosque.js'), // Буюк джамия, НАИМ (и 'muzei:14')
  'arhitektura:26': () => import('./universiada.js'), // Зала „Универсиада“ (и 'koncertni_zali:6')
  'arhitektura:3': () => import('./festivalna.js'), // Зала „Фестивална“
  'arhitektura:25': () => import('./tv-tower.js'), // Телевизионна кула
};
