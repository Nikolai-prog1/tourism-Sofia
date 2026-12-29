// При напускане на страницата картата сама освобождава видеопаметта си.
//
//   releaseOnLeave(map)   // веднага след new maplibregl.Map
//
// Двигателят на Safari пази буферите и текстурите на напуснатата страница. Всяко презареждане и всяка смяна на
// езика добавяха около 350 MB, а на телефон това свършва със спряна карта. Освобождава се само изрично изтритото,
// затова създаденото се помни. Тестове: tests/leave.test.mjs.
//
// VertexArray и Framebuffer са малки, но държат живи изтритите буфери и текстури, към които сочат.
const KINDS = ['VertexArray', 'Framebuffer', 'Buffer', 'Texture', 'Renderbuffer', 'Program'];

export function releaseOnLeave(map) {
  const canvas = map.getCanvas(), gl = canvas.getContext('webgl2'), live = new Map();
  if (!gl) return;
  for (const kind of KINDS) {
    const create = gl[`create${kind}`], remove = gl[`delete${kind}`];
    gl[`create${kind}`] = () => {
      const made = create.call(gl);
      live.set(made, remove);
      return made;
    };
    gl[`delete${kind}`] = (object) => {
      live.delete(object);
      remove.call(gl, object);
    };
  }
  canvas.addEventListener('webglcontextlost', () => live.clear());

  let released = false;
  addEventListener('pagehide', ({ persisted }) => {
    // Chrome и Firefox пазят страницата за „Назад“, а щом паметта потрябва, я махат заедно с всичко нейно.
    if (persisted && !navigator.vendor.includes('Apple')) return;
    released = true;
    for (const [object, remove] of live) remove.call(gl, object);
    live.clear();
  });
  // Върната с „Назад“, страницата вече е без картината си. Продължава оттам, където е била (visit.js).
  addEventListener('pageshow', () => { if (released) location.reload(); });
}
