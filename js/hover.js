// Посочване с мишката: надпис до курсора, ръчичка и оцветяване на обекта, който ще се отвори с клик.
//
//   createHover({ map, find, highlight })
//   find(точка) → { title, sub, target } или null; { target: null } е само ръчичка (спирка, превозно средство)
//   highlight(target | null) се вика само при смяна на надписа или обекта
//
// Докато картата се движи, нищо не се цели. Когато спре, се проверява какво е останало под курсора.
const PAUSE = 50; // мс между две търсения: лъчът минава през всеки триъгълник на посочените модели
const GAP = 16; // разстояние от курсора до надписа

export function createHover({ map, find, highlight }) {
  const box = map.getContainer();
  const tip = document.createElement('div');
  tip.className = 'hover-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.hidden = true;
  const title = document.createElement('strong'), sub = document.createElement('span');
  tip.append(title, sub);
  box.append(tip);

  let point = null, current = '', timer = 0, searched = -Infinity;

  function place() {
    const x = point.x + GAP + tip.offsetWidth > box.clientWidth ? point.x - GAP - tip.offsetWidth : point.x + GAP;
    const y = point.y + GAP + tip.offsetHeight > box.clientHeight ? point.y - GAP - tip.offsetHeight : point.y + GAP;
    tip.style.transform = `translate(${Math.max(0, x)}px, ${Math.max(0, y)}px)`;
  }
  function show(hit) {
    map.getCanvas().style.cursor = hit ? 'pointer' : '';
    const key = hit?.target ? `${hit.target.key}|${hit.title}` : '';
    if (key === current) return;
    current = key;
    tip.hidden = !key;
    if (key) {
      title.textContent = hit.title;
      sub.textContent = hit.sub;
      place();
    }
    highlight(key ? hit.target : null);
  }
  function search() {
    timer = 0;
    if (!point || map.isMoving()) return;
    show(find(point));
    searched = performance.now();
  }
  function clear() {
    clearTimeout(timer);
    timer = 0;
    show(null);
  }

  map.on('mousemove', (e) => {
    point = e.point;
    if (!tip.hidden) place();
    timer ||= setTimeout(search, Math.max(0, PAUSE - (performance.now() - searched)));
  });
  map.on('mouseout', () => { point = null; clear(); });
  map.on('movestart', clear);
  map.on('click', clear);
  map.on('moveend', search);
}
