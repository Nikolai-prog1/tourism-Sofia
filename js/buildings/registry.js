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
  'arhitektura:19': () => import('./ndk.js?v=c4731503'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=c4731503'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=c4731503'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=c4731503'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=c4731503'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=c4731503'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=c4731503'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=c4731503'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=c4731503'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=c4731503'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=c4731503'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=c4731503'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=c4731503'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=c4731503'),
  'arhitektura:18': () => import('./parliament.js?v=c4731503'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=c4731503'), // БАН
  'arhitektura:11': () => import('./library.js?v=c4731503'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=c4731503'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=c4731503'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=c4731503'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=c4731503'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=c4731503'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=c4731503'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=c4731503'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=c4731503'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=c4731503'), // Президентство
  'muzei:16': () => import('./nim.js?v=c4731503'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=c4731503'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=c4731503'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=c4731503'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=c4731503'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=c4731503'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=c4731503'), // Статуята на Св. София
};
