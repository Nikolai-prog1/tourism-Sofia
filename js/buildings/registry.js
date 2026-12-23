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
  'arhitektura:19': () => import('./ndk.js?v=0741d10f'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=0741d10f'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=0741d10f'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=0741d10f'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=0741d10f'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=0741d10f'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=0741d10f'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=0741d10f'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=0741d10f'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=0741d10f'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=0741d10f'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=0741d10f'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=0741d10f'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=0741d10f'),
  'arhitektura:18': () => import('./parliament.js?v=0741d10f'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=0741d10f'), // БАН
  'arhitektura:11': () => import('./library.js?v=0741d10f'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=0741d10f'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=0741d10f'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=0741d10f'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=0741d10f'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=0741d10f'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=0741d10f'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=0741d10f'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=0741d10f'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=0741d10f'), // Президентство
  'muzei:16': () => import('./nim.js?v=0741d10f'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=0741d10f'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=0741d10f'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=0741d10f'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=0741d10f'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=0741d10f'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:14': () => import('./sofia-statue.js?v=0741d10f'), // Статуята на Св. София
};
