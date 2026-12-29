import type { SplitState } from './billSplit';

// La división de la cuenta solo ayuda a cobrar: vive en este navegador y nunca
// se envía al servidor.
const PREFIX = 'split:';
const TTL_MS = 48 * 60 * 60 * 1000;

function read(key: string): SplitState | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!stored || Date.now() - stored.savedAt > TTL_MS) return null;
    const state = stored.state;
    const valid = (state?.mode === 'equal' || state?.mode === 'people')
      && Array.isArray(state.equalParts) && Array.isArray(state.people) && typeof state.units === 'object';
    return valid ? state : null;
  } catch {
    return null;
  }
}

function purge() {
  const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  for (const key of keys) {
    if (key?.startsWith(PREFIX) && !read(key)) localStorage.removeItem(key);
  }
}

export function loadSplit(orderId: string): SplitState | null {
  return read(PREFIX + orderId);
}

export function saveSplit(orderId: string, state: SplitState): void {
  try {
    purge();
    localStorage.setItem(PREFIX + orderId, JSON.stringify({ savedAt: Date.now(), state }));
  } catch {
    // Sin almacenamiento (lleno o bloqueado) se cobra igual, solo no se recuerda.
  }
}

export function clearSplit(orderId: string): void {
  try {
    localStorage.removeItem(PREFIX + orderId);
  } catch {
    // Igual que arriba: nunca puede impedir facturar ni eliminar.
  }
}
