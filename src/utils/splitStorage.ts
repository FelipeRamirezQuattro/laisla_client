import type { SplitState } from './billSplit';
import { paymentOptions } from './payments';

// La división de la cuenta solo ayuda a cobrar: vive en este navegador y nunca
// se envía al servidor.
const PREFIX = 'split:';
const TTL_MS = 48 * 60 * 60 * 1000;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPayer = (value: unknown) => isObject(value) && paymentOptions.some((option) => option.value === value.method);
const isPerson = (value: unknown) => isPayer(value) && isObject(value) && typeof value.id === 'string' && typeof value.name === 'string';
const isUnitList = (value: unknown) =>
  Array.isArray(value) && value.every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === 'string'));

// Se valida a fondo: un dato mal formado no puede impedir facturar.
function isSplitState(state: unknown): state is SplitState {
  return isObject(state)
    && (state.mode === 'equal' || state.mode === 'people')
    && Array.isArray(state.equalParts) && state.equalParts.length >= 2 && state.equalParts.every(isPayer)
    && Array.isArray(state.people) && state.people.every(isPerson)
    && isObject(state.units) && Object.values(state.units).every(isUnitList);
}

function read(key: string): SplitState | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!stored || !(Date.now() - stored.savedAt <= TTL_MS)) return null;
    return isSplitState(stored.state) ? stored.state : null;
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
