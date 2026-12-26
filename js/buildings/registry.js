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
  'arhitektura:19': () => import('./ndk.js?v=4eeb4dbc'), // Национален дворец на културата
  't:1311': () => import('./boyana.js?v=4eeb4dbc'), // Боянска църква
  't:1315': () => import('./saint-joseph.js?v=4eeb4dbc'), // Католическа катедрала „Св. Йосиф“
  't:2276': () => import('./nevsky.js?v=4eeb4dbc'), // Храм-паметник „Св. Александър Невски“
  't:2758': () => import('./russian-church.js?v=4eeb4dbc'), // Руската църква „Св. Николай Чудотворец“
  't:2759': () => import('./rotunda.js?v=4eeb4dbc'), // Ротонда „Св. Георги“
  't:2760': () => import('./petka-samardzhiyska.js?v=4eeb4dbc'), // „Св. Петка Самарджийска“
  't:1323': () => import('./saint-sofia.js?v=4eeb4dbc'), // Базилика „Света София“
  't:1322': () => import('./synagogue.js?v=4eeb4dbc'), // Софийска синагога (и 'arhitektura:22')
  't:2678': () => import('./sveta-nedelya.js?v=4eeb4dbc'), // Катедрален храм „Св. Неделя“
  't:2321': () => import('./sveta-paraskeva.js?v=4eeb4dbc'), // „Св. великомъченица Параскева“
  't:2757': () => import('./sedmochislenitsi.js?v=4eeb4dbc'), // „Св. Седмочисленици“ (и 'arhitektura:10')
  't:2679': () => import('./banya-bashi.js?v=4eeb4dbc'), // Джамия „Баня Баши“ (и 'arhitektura:0')
  'arhitektura:27': () => import('./synod-palace.js?v=4eeb4dbc'),
  'arhitektura:18': () => import('./parliament.js?v=4eeb4dbc'), // Народно събрание
  'arhitektura:12': () => import('./academy.js?v=4eeb4dbc'), // БАН
  'arhitektura:11': () => import('./library.js?v=4eeb4dbc'), // Народна библиотека
  'arhitektura:13': () => import('./bnb.js?v=4eeb4dbc'), // БНБ
  'arhitektura:28': () => import('./palace.js?v=4eeb4dbc'), // Княжески дворец, галерия „Двореца“
  'arhitektura:24': () => import('./printing-house.js?v=4eeb4dbc'), // Държавна печатница, „Квадрат 500“
  'arhitektura:7': () => import('./justice.js?v=4eeb4dbc'), // Съдебна палата
  'arhitektura:9': () => import('./university.js?v=4eeb4dbc'), // Софийски университет
  'arhitektura:20': () => import('./party-house.js?v=4eeb4dbc'), // Партиен дом
  'arhitektura:30': () => import('./balkan-palace.js?v=4eeb4dbc'), // Хотел „София Балкан Палас“
  'arhitektura:31': () => import('./council-of-ministers.js?v=4eeb4dbc'), // Министерски съвет
  'arhitektura:32': () => import('./presidency.js?v=4eeb4dbc'), // Президентство
  'muzei:16': () => import('./nim.js?v=4eeb4dbc'), // Национален исторически музей
  'arhitektura:16': () => import('./tzum.js?v=4eeb4dbc'), // ЦУМ
  'arhitektura:15': () => import('./halls.js?v=4eeb4dbc'), // Централни хали
  'arhitektura:6': () => import('./mineral-bath.js?v=4eeb4dbc'), // Минерална баня, Регионален исторически музей
  'arhitektura:21': () => import('./opera.js?v=4eeb4dbc'), // Софийска опера и балет
  'arhitektura:2': () => import('./buyuk-mosque.js?v=4eeb4dbc'), // Буюк джамия, НАИМ (и 'muzei:14')
  'pametnici:0': () => import('./battenberg.js?v=4eeb4dbc'), // Гробницата на Батенберг
  'pametnici:1': () => import('./evlogi.js?v=4eeb4dbc'), // Евлоги и Христо Георгиеви
  'pametnici:3': () => import('./slaveykovi.js?v=4eeb4dbc'), // Петко и Пенчо Славейкови
  'pametnici:4': () => import('./doctors.js?v=4eeb4dbc'), // Докторският паметник
  'pametnici:5': () => import('./evtimiy.js?v=4eeb4dbc'), // Патриарх Евтимий
  'pametnici:6': () => import('./kliment.js?v=4eeb4dbc'), // Св. Климент Охридски
  'pametnici:7': () => import('./kiril.js?v=4eeb4dbc'), // Св. св. Кирил и Методий
  'pametnici:8': () => import('./letets.js?v=4eeb4dbc'), // На българския летец
  'pametnici:9': () => import('./opalchenets.js?v=4eeb4dbc'), // Паметник на българския опълченец
  'pametnici:10': () => import('./tsar.js?v=4eeb4dbc'), // Цар Освободител
  'pametnici:11': () => import('./soldier.js?v=4eeb4dbc'), // Незнайният воин и лъвът
  'pametnici:12': () => import('./levski.js?v=4eeb4dbc'), // Васил Левски
  'pametnici:14': () => import('./sofia-statue.js?v=4eeb4dbc'), // Статуята на Св. София
  'pametnici:16': () => import('./atanasov.js?v=4eeb4dbc'), // Джон Атанасов
  'pametnici:17': () => import('./vazov.js?v=4eeb4dbc'), // Иван Вазов
};
