// Детайлни модели на отделни сгради, по един файл в тази папка.
//
// Всеки файл изнася:
//   build(footprint, project) → THREE.Group, с начало в точката footprint.at (както theatre.js).
//     footprint = { at: [lon, lat], rings: [[[lon, lat], ...], ...] | null, height }
//     project([lon, lat]) → [x, y] в метри; +X е изток, +Y е север, +Z е нагоре.
//     Ако сградата е извън кадастъра, rings е null, а at е точката от слоя.
//   view (по избор) = { bearing, pitch, maxZoom } за приближаването при избор на обекта;
//     без контур (паметниците) мащабът е zoom.
//   prepare(options) → Promise (по избор): скулптурата се моделира в отделна нишка преди build (casting.js,
//     формата е в clay/). landmarks.js и main.js го чакат, без да спират картата.
//
// Повечето сгради са build = building(AXIS, palette, draw) от kit.js, а моделите по снимки са photoModel.
// tests/buildings.test.mjs строи всеки модел и проверява, че стои върху контура си.
//
// Ключът е записът от тематичния слой. Моделът важи и за другите записи в същия кадастрален
// контур (например 'arhitektura:24' покрива и 'galerii:5').
export const detailed = {
  'arhitektura:19': () => import('./ndk.js?v=fc7b3e0c'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=fc7b3e0c'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=fc7b3e0c'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=fc7b3e0c'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=fc7b3e0c'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=fc7b3e0c'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=fc7b3e0c'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=fc7b3e0c'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=fc7b3e0c'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=fc7b3e0c'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=fc7b3e0c'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=fc7b3e0c'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=fc7b3e0c'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=fc7b3e0c'),
  'arhitektura:18': () => import('./parliament.js?v=fc7b3e0c'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=fc7b3e0c'), // БАН
  'arhitektura:11': () => import('./library.js?v=fc7b3e0c'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=fc7b3e0c'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=fc7b3e0c'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=fc7b3e0c'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=fc7b3e0c'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=fc7b3e0c'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=fc7b3e0c'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=fc7b3e0c'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=fc7b3e0c'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=fc7b3e0c'), // Президентство
  'muzei:16': () => import('./nim.js?v=fc7b3e0c'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=fc7b3e0c'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=fc7b3e0c'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=fc7b3e0c'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=fc7b3e0c'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=fc7b3e0c'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:0': () => import('./battenberg.js?v=fc7b3e0c'), // Гробницата на Батенберг
  'pametnici:1': () => import('./evlogi.js?v=fc7b3e0c'), // Евлоги и Христо Георгиеви
  'pametnici:3': () => import('./slaveykovi.js?v=fc7b3e0c'), // Петко и Пенчо Славейкови
  'pametnici:4': () => import('./doctors.js?v=fc7b3e0c'), // Докторският паметник
  'pametnici:5': () => import('./evtimiy.js?v=fc7b3e0c'), // Патриарх Евтимий
  'pametnici:6': () => import('./kliment.js?v=fc7b3e0c'), // Св. Климент Охридски
  'pametnici:7': () => import('./kiril.js?v=fc7b3e0c'), // Св. св. Кирил и Методий
  'pametnici:8': () => import('./letets.js?v=fc7b3e0c'), // На българския летец
  'pametnici:9': () => import('./opalchenets.js?v=fc7b3e0c'), // Паметник на българския опълченец
  'pametnici:10': () => import('./tsar.js?v=fc7b3e0c'), // Цар Освободител
  'pametnici:11': () => import('./soldier.js?v=fc7b3e0c'), // Незнайният воин и лъвът
  'pametnici:12': () => import('./levski.js?v=fc7b3e0c'), // Васил Левски
  'pametnici:14': () => import('./sofia-statue.js?v=fc7b3e0c'), // Статуята на Св. София
  'pametnici:16': () => import('./atanasov.js?v=fc7b3e0c'), // Джон Атанасов
  'pametnici:17': () => import('./vazov.js?v=fc7b3e0c'), // Иван Вазов
};
