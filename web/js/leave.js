// Напуснатата карта не остава в паметта.
//
//   releaseOnLeave(map)   // веднага след new maplibregl.Map
//   dropKeptMaps()        // веднъж, преди картата: запазената за „Назад“ предишна карта се изхвърля
//
// Двигателят на Safari пази буферите и текстурите на напуснатата страница, а Firefox ги освобождава чак след време.
// Всяко презареждане и всяка смяна на езика добавяха около 350 MB, а на телефон това свършва със спряна карта.
// Освобождава се само изрично изтритото, затова създаденото се помни. Тестове: tests/leave.test.mjs.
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
    // Chrome (също Edge, Opera, Samsung) показва запазената страница веднага, а излишната маха с всичко нейно.
    if (persisted && navigator.vendor === 'Google Inc.') return;
    released = true;
    for (const [object, remove] of live) remove.call(gl, object);
    gl.flush(); // Firefox изпълнява натрупаното чак тогава
    live.clear();
  });
  // Върната с „Назад“, страницата вече е без картината си. Продължава оттам, където е била (visit.js).
  addEventListener('pageshow', () => { if (released) location.reload(); });
}

/**
 * Chrome пази цели няколко напуснати страници: след смяна на езика в паметта оставаха две карти, след пет смени –
 * шест. Съобщение към запазена страница е сред нещата, заради които я изхвърля.
 */
export function dropKeptMaps() {
  try {
    const channel = new BroadcastChannel('sofia-map');
    channel.onmessage = () => {}; // без слушател съобщението не важи за страницата
    channel.postMessage('open');
  } catch { /* Няма го в Safari преди 15.4 и при забранено съхранение: тогава решава браузърът. */ }
}
