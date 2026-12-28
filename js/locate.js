// Бутонът „Къде съм“: показва посетителя на картата и го следва, докато той не я премести.
// Браузърът пита за разрешение чак при натискане; местоположението не се записва и не се изпраща.
//
//   addLocate(map, show)        // show(текст) съобщава грешка, show() я маха
import { tr } from './i18n.js?v=9d1bca7c';

/** Защо няма местоположение. code е от GeolocationPositionError. */
export const locateError = (code) => (code === 1
  ? tr('Няма достъп до местоположението. Разреши го за този сайт в браузъра и обнови страницата.')
  : tr('Местоположението не е намерено. Опитай отново след малко.'));

export function addLocate(map, show) {
  const control = new window.maplibregl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    fitBoundsOptions: { maxZoom: 17 },
    trackUserLocation: true,
  });
  map.addControl(control, 'top-right');
  control.on('geolocate', () => show());
  control.on('error', ({ code }) => show(locateError(code)));
  const button = map.getContainer().querySelector('.maplibregl-ctrl-geolocate');
  // Картата е само за София и околността (REGION в terrain.js). Второто натискане изключва търсенето.
  control.on('outofmaxbounds', () => {
    show(tr('В момента си извън картата на София.'));
    if (button.classList.contains('maplibregl-ctrl-geolocate-active-error')) control.trigger();
  });
  // MapLibre 5.24 спира следването при влачене, но не и при полет със смяна на мащаба. Без това
  // следващото местоположение би дръпнало картата обратно от избраното място.
  map.on('movestart', ({ geolocateSource, originalEvent }) => {
    if (geolocateSource || originalEvent || control._watchState !== 'ACTIVE_LOCK') return;
    control._watchState = 'BACKGROUND';
    button.classList.replace('maplibregl-ctrl-geolocate-active', 'maplibregl-ctrl-geolocate-background');
  });
}
