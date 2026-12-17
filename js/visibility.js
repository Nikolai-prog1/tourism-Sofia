// Кои 3D модели се виждат. Правилото на едно място, без three, MapLibre и DOM.
//
//   const { shown, occupied } = visibleModels(state);
//
// Едно място (контур, `ref`) се показва с най-много един модел. Предимството е:
//   1. храмовете, които са включени (по вероизповедание, избрани или винаги видими);
//   2. 3D сканиранията, които са заредени и включени;
//   3. моделите от тематичните слоеве: винаги видимите, избраният и акцентът, а останалите
//      при мащаб от minZoom нагоре, ако слоят им е включен (и маршрутът съвпада).
// `occupied` са контурите с модел: кадастърът и фасадите не ги рисуват.
//
// state = {
//   show,                  // слоят „3D модели“ е включен
//   zoom, minZoom,         // мащабът и прагът за моделите на слоевете
//   themesOn: Set,         // включените тематични слоеве
//   route,                 // избраният маршрут или ''
//   selected, featured,    // ключ на избрания запис и на акцента ('' ако няма)
//   temples: [{ key, ref, on }],
//   scans: [{ ref }],      // само включените и заредени
//   buildings: [{ key, ref, entries: [{ key, layer, route, always }] }],
// }
// Връща shown: Set от ключовете на показаните храмове и сгради, occupied: Set от ref.
// Тестовете са в tests/visibility.test.mjs.

export function visibleModels({ show, zoom, minZoom, themesOn, route, selected, featured, temples, scans, buildings }) {
  const shown = new Set();
  const occupied = new Set();
  const take = (key, ref) => {
    shown.add(key);
    if (ref != null) occupied.add(ref);
  };

  for (const t of temples) if (show && t.on) take(t.key, t.ref);
  for (const s of scans) if (s.ref != null) occupied.add(s.ref);

  const wanted = (e) => e.always || e.key === selected || e.key === featured
    || (zoom >= minZoom && themesOn.has(e.layer) && (!e.route || !route || route === e.route));
  for (const b of buildings) {
    if (show && !occupied.has(b.ref) && b.entries.some(wanted)) take(b.key, b.ref);
  }
  return { shown, occupied };
}
