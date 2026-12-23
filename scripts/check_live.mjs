// Наблюдение отвън: публикуваният сайт и живият поток на ЦГМ.
//
//   node scripts/check_live.mjs [адрес на сайта]
//
// Сайт: check_site.mjs. ЦГМ: CORS, възраст на пакета, непознати линии спрямо публикуваната мрежа и
// края на разписанието. При проблем повтаря веднъж след минута; грешка е само повторен проблем.
// Съобщенията отделят повредено издание („сайт“) от външен отказ („ЦГМ“): връщането на стара
// версия не оправя ЦГМ. Пуска се по разписание от .github/workflows/monitor.yml.
import { pathToFileURL } from 'node:url';
import { decodeRealtime } from '../web/js/gtfs-rt.js';
import { checkUrl } from './check_site.mjs';

const FEED = 'https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions';

/** Проблемите в един пакет. now и time са в секунди. */
export function feedProblems({ time, vehicles }, network, { now, cors }) {
  const problems = [];
  if (!cors) problems.push('ЦГМ: липсва CORS, браузърите няма да получат позициите');
  if (!time || Math.abs(now - time) > 300) problems.push(`ЦГМ: остарял пакет (${time ? Math.round(now - time) + ' s' : 'без час'})`);
  const unknown = vehicles.filter((v) => !network.routes[v.route]);
  if (unknown.length >= 5 && unknown.length > vehicles.length * 0.1) {
    problems.push(`ЦГМ: ${unknown.length} от ${vehicles.length} коли са с непозната линия (${[...new Set(unknown.map((v) => v.route))].slice(0, 8).join(', ')}); `
      + 'нужен е нов GTFS архив и scripts/build_transport.py');
  }
  const until = /^(\d{4})(\d\d)(\d\d)$/.exec(network.until ?? '');
  if (until && (Date.UTC(until[1], until[2] - 1, until[3]) / 1000 - now) / 86400 < 14) {
    problems.push(`ЦГМ: разписанието важи до ${network.until}; нужен е нов GTFS архив`);
  }
  return problems;
}

async function check(site) {
  const problems = (await checkUrl(site)).map((text) => `сайт: ${text}`);
  try {
    const signal = AbortSignal.timeout(20000);
    const [network, feed] = await Promise.all([fetch(new URL('data/transport/network.json', site), { signal }),
      fetch(FEED, { signal, headers: { Origin: new URL(site).origin } })]);
    if (!network.ok) problems.push(`сайт: network.json: HTTP ${network.status}`);
    else if (!feed.ok) problems.push(`ЦГМ: HTTP ${feed.status}`);
    else problems.push(...feedProblems(decodeRealtime(await feed.arrayBuffer()), await network.json(),
      { now: Date.now() / 1000, cors: feed.headers.has('access-control-allow-origin') }));
  } catch (error) { problems.push(`ЦГМ: ${error.message}`); }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = process.argv[2] ?? 'https://nikolai-prog1.github.io/tourism-Sofia/';
  let problems = await check(site);
  if (problems.length) {
    console.log(problems.join('\n') + '\nПовтарям след минута…');
    await new Promise((resolve) => setTimeout(resolve, 60000));
    problems = await check(site);
  }
  for (const text of problems) console.error('ГРЕШКА:', text);
  if (!problems.length) console.log('Сайтът и живият поток са наред.');
  process.exitCode = problems.length ? 1 : 0;
}
