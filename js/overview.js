// Обзорната карта гледа на север. Докато основната камера се движи,
// променяме само червената рамка. При излизане от района местим и фона.
import { MAP_NAME, tr } from './i18n.js?v=5b881977';
import { releaseOnLeave } from './leave.js?v=5b881977';
import { askAgain } from './retry.js?v=5b881977';

export function addOverview(map) {
  const box = document.querySelector('#overview');
  const toggle = box.querySelector('button');
  const host = box.querySelector('.overview__map');
  const frame = box.querySelector('.overview__frame');
  const tools = box.querySelector('.overview__tools');
  const [closer, farther, reset] = tools.querySelectorAll('button');
  const small = matchMedia('(max-width: 1020px), (max-height: 560px)');
  const downtown = [23.3225, 42.6965];
  let overview;
  let raf, drag, manualZoom = false;

  function draw() {
    raf = null;
    if (host.hidden || !overview || !box.offsetWidth) return;
    const center = overview.project(map.getCenter());
    const scale = 2 ** (overview.getZoom() - map.getZoom());
    const canvas = map.getCanvas();
    const width = Math.max(12, canvas.clientWidth * scale);
    const height = Math.max(9, canvas.clientHeight * scale);
    frame.style.width = width + 'px';
    frame.style.height = height + 'px';
    frame.classList.toggle('is-draggable', width < host.clientWidth * 0.8 && height < host.clientHeight * 0.8);
    frame.style.transform = 'translate(' + center.x + 'px,' + center.y + 'px) translate(-50%,-50%) rotate(' + map.getBearing() + 'deg)';
  }
  function schedule() {
    if (!host.hidden && !raf) raf = requestAnimationFrame(draw);
  }
  function sync() {
    if (host.hidden || !overview || !box.offsetWidth || drag) return;
    const zoom = manualZoom ? overview.getZoom() : Math.min(10.3, map.getZoom() - 3.8);
    const center = overview.project(map.getCenter());
    const outside = Math.abs(center.x - host.clientWidth / 2) > host.clientWidth * 0.39
      || Math.abs(center.y - host.clientHeight / 2) > host.clientHeight * 0.39;
    if (outside || zoom !== overview.getZoom()) overview.jumpTo({ center: map.getCenter(), zoom });
    schedule();
  }
  function navigation() {
    overview.touchZoomRotate.disableRotation();
    overview.keyboard.disableRotation();
    overview.getCanvas().setAttribute('aria-label', tr('Обзорна карта. Стрелки за преместване, плюс и минус за мащаб.'));
    overview.on('move', schedule);
    overview.on('zoomstart', (e) => { if (e.originalEvent) manualZoom = true; });
    closer.onclick = () => { manualZoom = true; overview.zoomIn(); };
    farther.onclick = () => { manualZoom = true; overview.zoomOut(); };
    reset.onclick = () => {
      manualZoom = false;
      overview.jumpTo({ center: map.getCenter(), zoom: Math.min(10.3, map.getZoom() - 3.8) });
    };
    overview.on('click', (event) => {
      if (host.getAttribute('aria-busy') === 'true') return;
      map.panTo(event.lngLat, { duration: 450 });
      if (small.matches) expand(false);
    });

    // Колелото над рамката също мащабира обзорната карта. Само когато
    // хванем рамката, местим главната камера вместо подложката.
    overview.getCanvasContainer().append(frame);
    frame.addEventListener('mousedown', (e) => e.stopPropagation());
    frame.addEventListener('touchstart', (e) => e.stopPropagation());
    frame.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || drag) return;
      overview.stop();
      map.stop();
      frame.setPointerCapture(e.pointerId);
      const { x, y } = overview.project(map.getCenter());
      drag = { id: e.pointerId, dx: x - e.clientX, dy: y - e.clientY };
    });
    frame.addEventListener('pointermove', (e) => {
      if (e.pointerId !== drag?.id) return;
      map.jumpTo({ center: overview.unproject([e.clientX + drag.dx, e.clientY + drag.dy]) });
    });
    frame.addEventListener('lostpointercapture', (e) => {
      if (e.pointerId !== drag?.id) return;
      drag = null;
      sync();
    });
  }
  function expand(show) {
    toggle.setAttribute('aria-expanded', String(show));
    toggle.title = show ? tr('Свий обзорната карта') : tr('Покажи обзорната карта');
    toggle.setAttribute('aria-label', toggle.title);
    host.hidden = !show;
    frame.hidden = !show;
    tools.hidden = !show;
    if (!show) return;
    if (!overview) {
      // Само двуизмерните слоеве от подложката. Релефът, транспортът
      // и моделите остават в основната карта.
      const { sources, layers, sprite, glyphs } = map.getStyle();
      const base = layers.filter((layer) => layer.type === 'background'
        || (layer.source === 'openmaptiles' && ['line', 'fill'].includes(layer.type)
          && !/^(building|boundary|tunnel|road_path)/.test(layer.id)));
      for (const layer of layers) {
        if (!['place_other', 'place_village', 'place_town', 'road_label'].includes(layer.id)) continue;
        const street = layer.id === 'road_label';
        base.push({ ...layer, minzoom: street ? 14 : 10,
          layout: { 'text-field': MAP_NAME, 'text-font': ['Roboto Regular'], 'text-size': 11,
            'text-padding': 6, 'symbol-placement': street ? 'line' : 'point' } });
      }
      try {
        overview = new window.maplibregl.Map({
          container: host, attributionControl: false, pixelRatio: 1,
          maxBounds: map.getMaxBounds(), maxZoom: 17, maxPitch: 0,
          dragRotate: false, touchPitch: false, doubleClickZoom: false, boxZoom: false,
          style: { version: 8, sources: { openmaptiles: sources.openmaptiles }, layers: base, sprite, glyphs },
          center: downtown, zoom: 10.3,
        });
        releaseOnLeave(overview);
      } catch (error) {
        // Някои телефони нямат ресурс за второ WebGL платно.
        box.hidden = true;
        console.warn('Обзорната карта не е достъпна.', error);
        return;
      }
      askAgain(overview);
      host.setAttribute('aria-busy', 'true');
      overview.once('load', () => {
        host.setAttribute('aria-busy', 'false');
        sync();
      });
      navigation();
    }
    overview.resize();
    sync();
  }
  toggle.addEventListener('click', () => expand(host.hidden));
  small.addEventListener('change', () => expand(!small.matches));
  map.on('move', schedule);
  map.on('moveend', sync);
  map.on('resize', sync);
  new ResizeObserver(() => { if (overview && !host.hidden && box.offsetWidth) { overview.resize(); sync(); } }).observe(host);
  box.hidden = false;
  expand(!small.matches);
}
