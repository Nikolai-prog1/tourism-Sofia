import { fitView } from './details.js?v=6785295';
import { metres } from './geom.js?v=6785295';

const radians = Math.PI / 180;
const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const mix = (from, to, t) => from + (to - from) * t;

// Пресечната точка на лъча със земята е пред високия обект. Така погледът минава
// през модела на височина lift, а в края няма преместване на центъра от въздуха.
function groundCenter([lon, lat], bearing, pitch, lift) {
  const offset = lift * Math.tan(pitch * radians);
  const degree = 40075016.686 / 360;
  return [lon + offset * Math.sin(bearing * radians) / (degree * Math.cos(lat * radians)),
    lat + offset * Math.cos(bearing * radians) / degree];
}

// shown се изпълнява, когато картата се покаже. Полет, поискан преди това (обект от началната
// страница), я изчаква: иначе камерата прелита, докато картата е още скрита.
export function createFlight(map, terrain, { reduced, shown }) {
  let visible = !shown;
  shown?.then(() => { visible = true; });
  let request = 0;
  let detachAnimation;

  function stop() {
    request++;
    detachAnimation?.();
    map.stop();
  }

  map.on('movestart', ({ originalEvent }) => {
    if (!originalEvent) return;
    request++;
    detachAnimation?.();
    map.setCenterClampedToGround(true);
  });

  // MapLibre 5.24 замразява височината на центъра във всяко easeTo и flyTo при релеф, а я пуска
  // само след движение с freezeElevation или в края на плъзгане. След инерцията на плъзгането
  // и след бутоните ± тя остава замразена и центърът не следва новите плочки на релефа.
  // Пускаме я, както MapLibre в края на полет: камерата остава на място, а центърът слиза на земята.
  map.on('moveend', () => {
    if (map._elevationFreeze && !map.isEasing() && map.getCenterClampedToGround()) map._finalizeElevation?.();
  });

  function mapGround(center) {
    const height = map.queryTerrainElevation(center);
    // MapLibre дава 0 и когато още няма плочка. В обхвата на картата няма морско равнище.
    return Number.isFinite(height) && height !== 0 ? height : null;
  }

  function animate(method, view, duration, endHeight, dip, onArrival) {
    const startPitch = map.getPitch();
    let startHeight = map.getCenterElevation();
    let time = 0, progress = 0, segmentStart = 0, targetHeight = endHeight;
    const height = () => mix(startHeight, targetHeight, (progress - segmentStart) / (1 - segmentStart));
    const previous = map.transformCameraUpdate;
    const update = (next) => {
      const elevation = height();
      const nominalPitch = mix(startPitch, view.pitch, progress);
      const pitch = Math.max(0, nominalPitch - dip * Math.sin(Math.PI * progress));
      if (next.pitch >= nominalPitch - 0.01 || next.pitch < 1) return { elevation, pitch };

      // MapLibre проверява сблъсъка преди куката, още на началната височина. При тази
      // корекция хоризонталното разстояние между камерата и центъра на картата е същото.
      const zoom = next.zoom + Math.log2(Math.sin(nominalPitch * radians) / Math.sin(next.pitch * radians));
      const metresPerPixel = 40075016.686 * Math.cos(next.center.lat * radians) / (512 * 2 ** zoom);
      const altitude = elevation + next.cameraToCenterDistance * metresPerPixel * Math.cos(pitch * radians);
      return altitude >= next.getCameraAltitude() ? { elevation, pitch, zoom } : { elevation, pitch: next.pitch };
    };
    const finish = () => {
      detach();
      if (progress === 1) onArrival();
    };
    function detach() {
      map.off('moveend', finish);
      if (map.transformCameraUpdate === update) map.transformCameraUpdate = previous;
      detachAnimation = null;
    }
    detachAnimation = detach;
    map.on('moveend', finish);
    map.transformCameraUpdate = update;
    map.setCenterClampedToGround(false);
    const easing = (t) => {
      // След пропуснат кадър наваксваме постепенно, за да не прескочи камерата през част от хода.
      time = t === 1 ? 1 : Math.min(t, time + 34 / duration);
      return (progress = ease(time));
    };
    map[method]({ ...view, duration, easing, freezeElevation: true, essential: true });

    return (newHeight) => {
      if (detachAnimation !== detach || progress > 0.9 || newHeight == null) return;
      startHeight = height();
      segmentStart = progress;
      targetHeight = newHeight;
    };
  }

  function clampAtGround() {
    const height = mapGround(map.getCenter());
    if (height != null && Math.abs(map.getCenterElevation() - height) <= 1) map.setCenterClampedToGround(true);
  }

  function arrive(id, exact) {
    exact.then(() => {
      if (id !== request || map.isMoving()) return;
      const center = map.getCenter();
      const ground = mapGround(center);
      // Земята под центъра още не е нарисувана: MapLibre ще вдигне центъра заедно с плочката.
      // Ако го вдигнем ние по-рано, картата се отдалечава, докато плочката дойде.
      if (ground == null) {
        map.setCenterClampedToGround(true);
        return;
      }
      if (Math.abs(map.getCenterElevation() - ground) > 2) {
        const view = { center, zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
        animate('easeTo', view, 300, ground, 0, clampAtGround);
      } else {
        clampAtGround();
      }
    });
  }

  function to(target, options = {}) {
    stop();
    const id = request;
    if (visible || options.initial) start(id, target, options);
    else shown.then(() => { if (id === request) start(id, target, options); });
  }

  function start(id, target, { padding = map.getPadding(), lift = 0, initial = false }) {
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const view = target.bounds ? fitView(target.bounds, { width, height, padding, ...target }) : { ...target };
    view.pitch ??= map.getPitch();
    view.bearing ??= map.getBearing();
    if (lift) view.center = groundCenter(view.center, view.bearing, view.pitch, lift);
    view.padding = padding;

    const bounds = map.getMaxBounds();
    const [lon, lat] = view.center;
    const at = bounds ? [Math.max(bounds.getWest(), Math.min(bounds.getEast(), lon)),
      Math.max(bounds.getSouth(), Math.min(bounds.getNorth(), lat))] : view.center;
    const exact = terrain.groundAt(at).catch(() => null);
    const estimate = mapGround(at) ?? map.getCenterElevation();
    if (initial) {
      // Без полет: MapLibre държи центъра на земята и го вдига с всяка нова плочка на релефа.
      map.jumpTo({ ...view, elevation: estimate });
      map.setCenterClampedToGround(true);
      return;
    }
    if (reduced()) {
      exact.then((height) => {
        if (id !== request) return;
        map.jumpTo({ ...view, elevation: height ?? estimate });
        clampAtGround();
      });
      return;
    }

    const km = metres(map.getCenter().toArray(), at) / 1000;
    const zoomChange = Math.abs(view.zoom - map.getZoom());
    const short = km <= 1.5 && zoomChange < 1.5;
    const duration = short ? 900 + 400 * Math.max(km / 1.5, zoomChange / 1.5)
      : Math.max(1400, Math.min(4200, 1100 + 700 * Math.log2(1 + km)));
    const dip = km > 10 ? Math.max(0, (map.getPitch() + view.pitch) / 2 - 35) : 0;
    const retarget = animate(short ? 'easeTo' : 'flyTo', view, duration, estimate, dip, () => arrive(id, exact));
    exact.then(retarget);
  }

  return { to, stop };
}
