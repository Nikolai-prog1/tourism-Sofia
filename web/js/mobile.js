// Телефон и таблет: една и съща страница, без отделно приложение.
//
// - На тесен екран панелите са листове отдолу. Листът се плъзга с пръст за дръжката или заглавието:
//   нагоре се разгъва на цял екран, надолу се свива, а още по-надолу се затваря.
// - На сензорен екран картата рисува с най-много 2 пиксела на точка: разликата не се вижда,
//   а видеокартата на телефона рисува до два пъти по-малко (екраните с 3x иначе са 9 пъти повече пиксели от 1x).
// - Бутоните + и − са излишни при щипване с два пръста; остават компасът и „Къде съм“.

/** Сензорен екран без мишка (телефон, таблет). */
export const coarse = () => matchMedia('(pointer: coarse)').matches;

/** Колко пиксела на точка рисува картата: на сензорен екран най-много 2. */
export function mapPixelRatio(dpr = globalThis.devicePixelRatio || 1, touch = coarse()) {
  return touch ? Math.min(dpr, 2) : dpr;
}

/**
 * Къде застава листът, когато пръстът се вдигне.
 * from: 'peek' или 'full'; height: височината в момента; peek и full: двете височини;
 * velocity: скорост в px/ms, положителна нагоре.
 * Връща 'peek', 'full' или 'close'.
 */
export function settle({ from, height, peek, full, velocity = 0 }) {
  if (velocity > 0.45) return 'full';
  if (velocity < -0.45) return from === 'full' && height > peek * 0.75 ? 'peek' : 'close';
  if (height < peek * 0.6) return 'close';
  return height > (peek + full) / 2 ? 'full' : 'peek';
}

/**
 * Прави панелите листове на тесен екран.
 * panels: елементите .panel; compact: MediaQueryList за тесния екран;
 * close(panel): затваря панела както бутонът ×.
 */
export function setupSheets(panels, compact, close) {
  for (const panel of panels) {
    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'panel__grip';
    grip.setAttribute('aria-label', 'Разгъни панела');
    grip.setAttribute('aria-expanded', 'false');
    panel.prepend(grip);

    const setState = (state) => {
      const full = state === 'full';
      panel.classList.toggle('is-full', full);
      grip.setAttribute('aria-expanded', String(full));
      grip.setAttribute('aria-label', full ? 'Свий панела' : 'Разгъни панела');
    };
    grip.addEventListener('click', () => {
      if (!moved) setState(panel.classList.contains('is-full') ? 'peek' : 'full');
    });
    // Отворен наново, панелът започва свит.
    new MutationObserver(() => { if (panel.hidden) setState('peek'); })
      .observe(panel, { attributes: true, attributeFilter: ['hidden'] });

    let drag = null, moved = false;
    const handles = [grip, panel.querySelector('.panel__head')].filter(Boolean);
    const onDown = (e) => {
      if (!compact.matches || e.button > 0) return;
      // Бутоните в заглавието (×) работят с докосване, не с плъзгане.
      if (e.target.closest('.panel__head button, .panel__head a')) return;
      moved = false;
      const rect = panel.getBoundingClientRect();
      drag = { id: e.pointerId, y: e.clientY, h: rect.height, from: panel.classList.contains('is-full') ? 'full' : 'peek', t: e.timeStamp, last: e.clientY, lastT: e.timeStamp, v: 0 };
    };
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (!moved && Math.abs(dy) < 6) return;
      if (!moved) { moved = true; panel.classList.add('is-dragging'); e.target.setPointerCapture?.(e.pointerId); }
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.v = 0.7 * ((drag.last - e.clientY) / dt) + 0.3 * drag.v;
      drag.last = e.clientY; drag.lastT = e.timeStamp;
      panel.style.maxHeight = 'none';
      panel.style.height = `${Math.max(48, drag.h - dy)}px`;
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const height = panel.getBoundingClientRect().height;
      const { from, v } = drag;
      drag = null;
      if (!moved) return;
      panel.classList.remove('is-dragging');
      panel.style.height = panel.style.maxHeight = '';
      const sizes = sheetSizes(panel);
      const to = settle({ from, height, velocity: v, ...sizes });
      if (to === 'close') { setState('peek'); close(panel); } else setState(to);
      // Кликът след плъзгане не бива да превключва листа.
      setTimeout(() => { moved = false; }, 0);
    };
    for (const h of handles) h.addEventListener('pointerdown', onDown);
    panel.addEventListener('pointermove', onMove);
    panel.addEventListener('pointerup', onUp);
    panel.addEventListener('pointercancel', onUp);
    compact.addEventListener('change', () => setState('peek'));
  }
}

/** Височините на свития и разгънатия лист според CSS (--sheet-peek, --sheet-full). */
function sheetSizes(panel) {
  const probe = (cls) => {
    const was = panel.className;
    panel.classList.toggle('is-full', cls === 'full');
    const h = parseFloat(getComputedStyle(panel).maxHeight) || panel.getBoundingClientRect().height;
    panel.className = was;
    return h;
  };
  return { peek: probe('peek'), full: probe('full') };
}

/** Контролите на картата: компас и „Къде съм“; на компютър и + и −. */
export function addMapControls(maplibregl, map, { status } = {}) {
  const touch = coarse();
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showZoom: !touch }), 'top-right');
  if (!('geolocation' in navigator)) return;
  const locate = new maplibregl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true, timeout: 10000 },
    fitBoundsOptions: { maxZoom: 17 },
    trackUserLocation: true,
    showAccuracyCircle: true,
  });
  map.addControl(locate, 'top-right');
  locate.on('outofmaxbounds', () => status?.('Намираш се извън картата на София.'));
  locate.on('error', () => status?.('Мястото ти не може да се определи. Разреши достъпа до местоположението.'));
}

/** Надписите на контролите на MapLibre на български (опцията locale на картата). */
export const MAP_LOCALE = {
  'AttributionControl.ToggleAttribution': 'Покажи или скрий източниците',
  'GeolocateControl.FindMyLocation': 'Къде съм',
  'GeolocateControl.LocationNotAvailable': 'Мястото ти не е достъпно',
  'NavigationControl.ResetBearing': 'Обърни картата на север',
  'NavigationControl.ZoomIn': 'Приближи',
  'NavigationControl.ZoomOut': 'Отдалечи',
};

/** Менюто в лентата на тесен екран: връзките към регистъра, методиката и източниците. */
export function setupNavMenu(nav, button) {
  const set = (open) => {
    nav.classList.toggle('is-menu', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => set(!nav.classList.contains('is-menu')));
  nav.querySelector('nav').addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('pointerdown', (e) => { if (!nav.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-menu')) { set(false); button.focus(); }
  });
}
