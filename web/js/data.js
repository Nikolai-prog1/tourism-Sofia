export async function readJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

export function once(load) {
  let pending;
  return () => (pending ??= load().catch((error) => {
    pending = undefined;
    throw error;
  }));
}
