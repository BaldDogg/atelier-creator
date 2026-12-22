// The same runtime supports development files and the self-contained HTML build.
const embedded = globalThis.__ATELIER_ASSETS__;
const base = embedded ? null : new URL('./assets/', import.meta.url);

export function assetUrl(filename) {
  if (!embedded) return new URL(filename, base).href;
  const value = embedded.images[filename];
  if (typeof value !== 'string') throw new Error(`Не найден встроенный ассет: ${filename}`);
  return value;
}

export async function readJson(name) {
  if (embedded) {
    if (!Object.hasOwn(embedded.models, name)) throw new Error(`Не найдена встроенная модель: ${name}`);
    return embedded.models[name];
  }
  const response = await fetch(new URL(name + '.json', base));
  if (!response.ok) throw new Error(`Не удалось загрузить ${name}.json (${response.status})`);
  return response.json();
}
