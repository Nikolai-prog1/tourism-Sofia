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
  'arhitektura:19': () => import('./ndk.js?v=fc886b8c'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=fc886b8c'), // Боянска църква
  't:2276': () => import('./nevsky.js?v=fc886b8c'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=fc886b8c'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=fc886b8c'), // Ротонда „Св. Георги“
  't:1323': () => import('./saint-sofia.js?v=fc886b8c'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=fc886b8c'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=fc886b8c'), // Катедрален храм „Св. Неделя“
  't:2757': () => import('./sedmochislenitsi.js?v=fc886b8c'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=fc886b8c'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'manastiri:0': () => import('./monastery-bistritsa.js?v=fc886b8c'),
  'manastiri:1': () => import('./monastery-buhovo.js?v=fc886b8c'),
  'manastiri:2': () => import('./monastery-divotino.js?v=fc886b8c'),
  'manastiri:3': () => import('./monastery-dragalevtsi.js?v=fc886b8c'),
  'manastiri:4': () => import('./monastery-german.js?v=fc886b8c'),
  'manastiri:5': () => import('./monastery-gorna-banya.js?v=fc886b8c'),
  'manastiri:6': () => import('./monastery-gorni-bogrov.js?v=fc886b8c'),
  'manastiri:7': () => import('./monastery-kladnitsa.js?v=fc886b8c'),
  'manastiri:8': () => import('./monastery-kokalyane.js?v=fc886b8c'),
  'manastiri:9': () => import('./monastery-kremikovtsi.js?v=fc886b8c'),
  'manastiri:10': () => import('./monastery-kurilo.js?v=fc886b8c'),
  'manastiri:11': () => import('./monastery-lozen.js?v=fc886b8c'),
  'manastiri:12': () => import('./monastery-obradovtsi.js?v=fc886b8c'),
  'manastiri:13': () => import('./monastery-podgumer.js?v=fc886b8c'),
  'manastiri:14': () => import('./monastery-seslavtsi.js?v=fc886b8c'),
  'manastiri:15': () => import('./monastery-zemen.js?v=fc886b8c'),
  'arhitektura:27': () => import('./synod-palace.js?v=fc886b8c'),
  'arhitektura:18': () => import('./parliament.js?v=fc886b8c'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=fc886b8c'), // БАН
  'arhitektura:11': () => import('./library.js?v=fc886b8c'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=fc886b8c'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=fc886b8c'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=fc886b8c'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=fc886b8c'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=fc886b8c'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=fc886b8c'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=fc886b8c'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=fc886b8c'), // Министерски съвет
  'arhitektura:23': () => import('./drawing-school.js?v=fc886b8c'), // Държавно рисувално училище
  'muzei:16': () => import('./nim.js?v=fc886b8c'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=fc886b8c'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=fc886b8c'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=fc886b8c'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=fc886b8c'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=fc886b8c'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=fc886b8c'), // Статуята на Св. София
};
