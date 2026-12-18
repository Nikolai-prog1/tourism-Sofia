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
  'arhitektura:19': () => import('./ndk.js?v=2c04fa7'), // Национален дворец на културата (и 'koncertni_zali:5')
  't:1311': () => import('./boyana.js?v=2c04fa7'), // Боянска църква
  't:2276': () => import('./nevsky.js?v=2c04fa7'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=2c04fa7'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=2c04fa7'), // Ротонда „Св. Георги“
  't:1323': () => import('./saint-sofia.js?v=2c04fa7'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=2c04fa7'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=2c04fa7'), // Катедрален храм „Св. Неделя“
  't:2757': () => import('./sedmochislenitsi.js?v=2c04fa7'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=2c04fa7'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'manastiri:0': () => import('./monastery-bistritsa.js?v=2c04fa7'),
  'manastiri:1': () => import('./monastery-buhovo.js?v=2c04fa7'),
  'manastiri:2': () => import('./monastery-divotino.js?v=2c04fa7'),
  'manastiri:3': () => import('./monastery-dragalevtsi.js?v=2c04fa7'),
  'manastiri:4': () => import('./monastery-german.js?v=2c04fa7'),
  'manastiri:5': () => import('./monastery-gorna-banya.js?v=2c04fa7'),
  'manastiri:6': () => import('./monastery-gorni-bogrov.js?v=2c04fa7'),
  'manastiri:7': () => import('./monastery-kladnitsa.js?v=2c04fa7'),
  'manastiri:8': () => import('./monastery-kokalyane.js?v=2c04fa7'),
  'manastiri:9': () => import('./monastery-kremikovtsi.js?v=2c04fa7'),
  'manastiri:10': () => import('./monastery-kurilo.js?v=2c04fa7'),
  'manastiri:11': () => import('./monastery-lozen.js?v=2c04fa7'),
  'manastiri:12': () => import('./monastery-obradovtsi.js?v=2c04fa7'),
  'manastiri:13': () => import('./monastery-podgumer.js?v=2c04fa7'),
  'manastiri:14': () => import('./monastery-seslavtsi.js?v=2c04fa7'),
  'manastiri:15': () => import('./monastery-zemen.js?v=2c04fa7'),
  'arhitektura:27': () => import('./synod-palace.js?v=2c04fa7'),
  'arhitektura:18': () => import('./parliament.js?v=2c04fa7'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=2c04fa7'), // БАН
  'arhitektura:11': () => import('./library.js?v=2c04fa7'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=2c04fa7'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=2c04fa7'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=2c04fa7'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=2c04fa7'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=2c04fa7'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=2c04fa7'), // Партиен дом
  'arhitektura:17': () => import('./theology.js?v=2c04fa7'), // Богословски факултет
  'arhitektura:30': () => import('./balkan-palace.js?v=2c04fa7'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=2c04fa7'), // Министерски съвет
  'arhitektura:23': () => import('./drawing-school.js?v=2c04fa7'), // Държавно рисувално училище
  'muzei:16': () => import('./nim.js?v=2c04fa7'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=2c04fa7'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=2c04fa7'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=2c04fa7'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=2c04fa7'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=2c04fa7'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=2c04fa7'), // Статуята на Св. София
};
