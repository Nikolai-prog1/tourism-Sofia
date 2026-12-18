// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     Ако сградата е извън кадастъра, rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=8a515220'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=8a515220'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=8a515220'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=8a515220'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=8a515220'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=8a515220'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=8a515220'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=8a515220'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=8a515220'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=8a515220'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=8a515220'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=8a515220'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=8a515220'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=8a515220'),
  'arhitektura:18': () => import('./parliament.js?v=8a515220'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=8a515220'), // БАН
  'arhitektura:11': () => import('./library.js?v=8a515220'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=8a515220'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=8a515220'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=8a515220'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=8a515220'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=8a515220'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=8a515220'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=8a515220'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=8a515220'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=8a515220'), // Президентство
  'muzei:16': () => import('./nim.js?v=8a515220'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=8a515220'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=8a515220'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=8a515220'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=8a515220'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=8a515220'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=8a515220'), // Статуята на Св. София
};
