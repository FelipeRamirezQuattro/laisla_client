import { itemKey } from '../components/orders/CartPanel';
import type { OrderItem, OrderPayment, PaymentMethod } from '../types';

export interface SplitPayer { method: PaymentMethod; paid: boolean }
export interface SplitPerson extends SplitPayer { id: string; name: string }
export interface SplitState {
  mode: 'equal' | 'people';
  equalParts: SplitPayer[];
  people: SplitPerson[];
  /** itemKey -> una lista de ids de persona por cada unidad */
  units: Record<string, string[][]>;
}
export interface SplitLine { key: string; name: string; quantity: number; amount: number }

const MIN_PARTS = 2;
const MAX_PARTS = 20;
const newPayer = (): SplitPayer => ({ method: 'cash', paid: false });

export function splitLines(items: OrderItem[]): SplitLine[] {
  const lines = new Map<string, SplitLine>();
  for (const item of items) {
    const amount = item.quantity * item.unitPrice;
    if (amount <= 0) continue; // las cortesías no se reparten
    const key = itemKey(item);
    const line = lines.get(key);
    if (line) {
      line.quantity += item.quantity;
      line.amount += amount;
    } else {
      lines.set(key, { key, name: item.productName, quantity: item.quantity, amount });
    }
  }
  return [...lines.values()];
}

export function newSplit(): SplitState {
  return { mode: 'equal', equalParts: [newPayer(), newPayer()], people: [], units: {} };
}

export function setPartCount(state: SplitState, count: number): SplitState {
  const size = Math.min(MAX_PARTS, Math.max(MIN_PARTS, Math.floor(count) || MIN_PARTS));
  return { ...state, equalParts: Array.from({ length: size }, (_, i) => ({ ...(state.equalParts[i] ?? newPayer()) })) };
}

export function addPerson(state: SplitState, name = ''): SplitState {
  const last = Math.max(0, ...state.people.map((p) => Number(p.id.slice(1))));
  return { ...state, people: [...state.people, { id: `p${last + 1}`, name, ...newPayer() }] };
}

export function removePerson(state: SplitState, id: string): SplitState {
  const units = Object.fromEntries(
    Object.entries(state.units).map(([key, list]) => [key, list.map((ids) => ids.filter((other) => other !== id))])
  );
  return { ...state, people: state.people.filter((p) => p.id !== id), units };
}

export function toggleUnit(state: SplitState, key: string, unit: number, personId: string): SplitState {
  const current = state.units[key] ?? [];
  const list = Array.from({ length: Math.max(current.length, unit + 1) }, (_, i) => [...(current[i] ?? [])]);
  list[unit] = list[unit].includes(personId)
    ? list[unit].filter((id) => id !== personId)
    : [...list[unit], personId];
  return { ...state, units: { ...state.units, [key]: list } };
}

export function reconcileSplit(state: SplitState, lines: SplitLine[]): SplitState {
  const known = new Set(state.people.map((p) => p.id));
  const units = Object.fromEntries(
    lines.map((line) => [
      line.key,
      Array.from({ length: line.quantity }, (_, i) => (state.units[line.key]?.[i] ?? []).filter((id) => known.has(id))),
    ])
  );
  return { ...state, units };
}

// Pesos enteros cuya suma es exacta: piso de cada parte y los pesos que faltan
// van a las mayores fracciones (empate: orden de la lista).
function roundShares(raw: number[]): number[] {
  const sum = raw.reduce((acc, value) => acc + value, 0);
  const target = Math.floor(sum + 1e-6);
  const shares = raw.map((value) => Math.floor(value + 1e-6));
  let missing = target - shares.reduce((acc, value) => acc + value, 0);
  const byFraction = raw
    .map((value, index) => ({ index, fraction: value - shares[index] }))
    .sort((a, b) => (Math.abs(b.fraction - a.fraction) < 1e-6 ? a.index - b.index : b.fraction - a.fraction));
  for (const { index } of byFraction) {
    if (missing <= 0) break;
    shares[index] += 1;
    missing -= 1;
  }
  const decimals = Math.round((sum - target) * 100) / 100;
  const first = shares.findIndex((value) => value > 0);
  if (decimals > 0 && first >= 0) shares[first] += decimals;
  return shares;
}

export function equalShares(total: number, parts: number): number[] {
  return roundShares(Array.from({ length: parts }, () => total / parts));
}

export function peopleShares(state: SplitState, lines: SplitLine[]): { amounts: Record<string, number>; unassigned: number } {
  const raw = new Map(state.people.map((p) => [p.id, 0]));
  let unassigned = 0;
  for (const line of lines) {
    const price = line.amount / line.quantity;
    for (let unit = 0; unit < line.quantity; unit += 1) {
      const ids = (state.units[line.key]?.[unit] ?? []).filter((id) => raw.has(id));
      if (ids.length === 0) unassigned += price;
      for (const id of ids) raw.set(id, raw.get(id)! + price / ids.length);
    }
  }
  const shares = roundShares([...raw.values()]);
  return { amounts: Object.fromEntries([...raw.keys()].map((id, i) => [id, shares[i]])), unassigned };
}

export function clearStalePaid(prev: SplitState, next: SplitState, total: number, lines: SplitLine[]): SplitState {
  const prevEqual = equalShares(total, prev.equalParts.length);
  const nextEqual = equalShares(total, next.equalParts.length);
  const prevPeople = peopleShares(prev, lines).amounts;
  const nextPeople = peopleShares(next, lines).amounts;
  return {
    ...next,
    equalParts: next.equalParts.map((part, i) => (part.paid && prevEqual[i] !== nextEqual[i] ? { ...part, paid: false } : part)),
    people: next.people.map((p) => (p.paid && prevPeople[p.id] !== nextPeople[p.id] ? { ...p, paid: false } : p)),
  };
}

export function splitPayments(state: SplitState, total: number, lines: SplitLine[]): OrderPayment[] | null {
  let payers: Array<{ method: PaymentMethod; amount: number }>;
  if (state.mode === 'equal') {
    const shares = equalShares(total, state.equalParts.length);
    payers = state.equalParts.map((part, i) => ({ method: part.method, amount: shares[i] }));
  } else {
    const { amounts, unassigned } = peopleShares(state, lines);
    if (unassigned > 0) return null;
    payers = state.people.map((p) => ({ method: p.method, amount: amounts[p.id] }));
  }
  const byMethod = new Map<PaymentMethod, number>();
  for (const { method, amount } of payers) {
    if (amount > 0) byMethod.set(method, (byMethod.get(method) ?? 0) + amount);
  }
  if (byMethod.size === 0) return null;
  return [...byMethod].map(([method, amount]) => ({ method, amount }));
}
