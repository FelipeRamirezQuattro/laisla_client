export function assertApiUrl(url) {
  if (!url || !/^https:\/\//.test(url) || /\/\/(localhost|127\.0\.0\.1)/.test(url)) {
    throw new Error(`VITE_API_BASE_URL debe ser la API de producción (https), no "${url ?? ''}"`);
  }
}

export function isEmptyMenu({ images }) {
  return !images?.length;
}

export function assertPage(path, { h1Count, textLength, failedRequests, menuImageCount }) {
  if (failedRequests.length) throw new Error(`${path}: la API falló (${failedRequests.join(', ')})`);
  if (h1Count !== 1) throw new Error(`${path}: debe tener un solo <h1>, tiene ${h1Count}`);
  if (textLength < 200 && !menuImageCount) throw new Error(`${path}: casi sin contenido (${textLength} caracteres)`);
}
