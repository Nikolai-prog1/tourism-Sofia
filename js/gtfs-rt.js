// Полетата от GTFS Realtime, които използва картата. Непознатите полета се пропускат.
function* fields(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0;
  const variable = () => {
    let value = 0;
    for (let shift = 0; shift < 70 && at < bytes.length; shift += 7) {
      const byte = bytes[at++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    throw new Error('Непълен GTFS пакет.');
  };
  while (at < bytes.length) {
    const tag = variable(), wire = tag & 7, id = tag >>> 3;
    if (!id) throw new Error('Невалидно поле в GTFS пакета.');
    if (wire === 0) {
      yield [id, variable()];
      continue;
    }
    const length = wire === 2 ? variable() : wire === 5 ? 4 : wire === 1 ? 8 : -1;
    if (length < 0 || length > bytes.length - at) throw new Error('Невалидна дължина в GTFS пакета.');
    if (wire === 2) yield [id, bytes.subarray(at, at + length)];
    if (wire === 5) yield [id, view.getFloat32(at, true)];
    at += length;
  }
}

const decoder = new TextDecoder();
const valueOf = (bytes, id) => {
  if (!bytes) return;
  for (const [field, value] of fields(bytes)) if (field === id) return value;
};
const stringOf = (bytes) => bytes ? decoder.decode(bytes) : '';

function tripOf(bytes) {
  if (!bytes) return {};
  const trip = Object.fromEntries(fields(bytes));
  const id = stringOf(trip[1]);
  return { id, route: stringOf(trip[5]) || id.split('-')[0], cancelled: trip[4] === 3 || trip[4] === 7 };
}

function vehicleOf(bytes, entity) {
  const vehicle = Object.fromEntries(fields(bytes));
  const trip = tripOf(vehicle[1]);
  if (!vehicle[2] || trip.cancelled) return null;
  const position = Object.fromEntries(fields(vehicle[2]));
  const at = [position[2], position[1]];
  if (!at.every(Number.isFinite) || Math.abs(at[0]) > 180 || Math.abs(at[1]) > 90) return null;
  const identifier = stringOf(valueOf(vehicle[8], 1));
  const label = stringOf(valueOf(vehicle[8], 2)) || identifier;
  const id = identifier ? `v:${identifier}` : entity ? `e:${entity}` : trip.id ? `t:${trip.id}` : '';
  const bearing = position[3];
  return { id, at, route: trip.route, vehicle: label, time: vehicle[5],
    bearing: bearing >= 0 && bearing < 360 ? bearing : undefined };
}

function* arrivalsOf(bytes) {
  const trip = tripOf(valueOf(bytes, 1));
  if (!trip.route || trip.cancelled) return;
  for (const [field, value] of fields(bytes)) {
    if (field !== 2) continue;
    const stop = Object.fromEntries(fields(value));
    if (!stop[4] || stop[5] === 1 || stop[5] === 2) continue;
    const time = valueOf(stop[3], 2) || valueOf(stop[2], 2);
    if (time) yield { stop: stringOf(stop[4]), route: trip.route, time };
  }
}

export function decodeRealtime(buffer) {
  const result = { time: 0, vehicles: [], arrivals: [] };
  for (const [field, value] of fields(new Uint8Array(buffer))) {
    if (field === 1) result.time = valueOf(value, 3) || 0;
    if (field !== 2) continue;
    const entity = stringOf(valueOf(value, 1));
    for (const [key, data] of fields(value)) {
      if (key === 3) result.arrivals.push(...arrivalsOf(data));
      if (key === 4) {
        const vehicle = vehicleOf(data, entity);
        if (vehicle) result.vehicles.push(vehicle);
      }
    }
  }
  return result;
}
