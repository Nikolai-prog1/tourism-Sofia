// Локалната рамка на сграда: lon/lat → метри около точка и завъртане в оста на сградата.
// Една формула за целия сайт (модели, страницата за преглед, scripts/dev/plan.mjs, тестовете).
// Без зависимости: тестовете са в tests/frame.test.mjs.
//
//   metresFrom(at)(point)              → [изток, север] в метри от at
//   toAxis([x, y], axis)               → координати в оста axis (градуси от изток, обратно на часовника)
//   localPlan(footprint, axis)         → пръстените на контура в оста на сградата, от footprint.at
//   ringsAround(rings, at, project, axis) → същото през проекцията на сцената (project от geom.js)
//   axisOf(ring)                       → главната ос на контура, градуси от изток в (-45°, 45°]
//
// metresFrom е равноъгълна проекция около at. Сцената на картата е в Меркатор (geom.makeProjector);
// на мащаба на една сграда разликата е под 0,2 %, затова подробните модели строят в метри,
// а кодът, който рисува направо в единиците на картата, минава през ringsAround с project.

const R = 6378137;
const RAD = Math.PI / 180;

// Редът на действията е същият като в досегашния kit.localPlan: някои модели броят прозорци
// по дължината на фасадата и при гранична дължина и последният знак на числото има значение.
export function metresFrom([lon0, lat0]) {
  const kx = Math.cos(lat0 * Math.PI / 180) * Math.PI / 180 * R;
  return ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * Math.PI / 180 * R];
}

export function toAxis([x, y], axis) {
  const c = Math.cos(axis * Math.PI / 180), s = Math.sin(axis * Math.PI / 180);
  return [c * x + s * y, -s * x + c * y];
}

export function ringsAround(rings, at, project = metresFrom(at), axis = 0) {
  const [ox, oy] = project(at);
  return rings.map((ring) => ring.map((point) => {
    const [x, y] = project(point);
    return axis ? toAxis([x - ox, y - oy], axis) : [x - ox, y - oy];
  }));
}

export function localPlan(footprint, axis) {
  if (!footprint?.rings) return null;
  return ringsAround(footprint.rings, footprint.at, metresFrom(footprint.at), axis);
}

/** Посоката на дългите ръбове, претеглени по дължина; ъглите се сравняват по модул 90°. */
export function axisOf(ring) {
  let sx = 0, sy = 0;
  for (let i = 1; i < ring.length; i++) {
    const dx = ring[i][0] - ring[i - 1][0], dy = ring[i][1] - ring[i - 1][1];
    const t = Math.atan2(dy, dx) * 4;
    const length = Math.hypot(dx, dy);
    sx += length * Math.cos(t);
    sy += length * Math.sin(t);
  }
  return Math.atan2(sy, sx) / 4 / RAD;
}
