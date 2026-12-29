import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSplit } from './billSplit';
import { clearSplit, loadSplit, saveSplit } from './splitStorage';

afterEach(() => { vi.useRealTimers(); });

describe('splitStorage', () => {
  it('guarda, lee y borra', () => {
    saveSplit('a', newSplit());
    expect(loadSplit('a')).toEqual(newSplit());
    clearSplit('a');
    expect(loadSplit('a')).toBeNull();
  });
  it('descarta lo que tiene más de 2 días, incluso de otros pedidos', () => {
    vi.useFakeTimers();
    saveSplit('viejo', newSplit());
    vi.advanceTimersByTime(48 * 3600_000 + 1);
    saveSplit('nuevo', newSplit());
    expect(localStorage.getItem('split:viejo')).toBeNull();
  });
  it('ignora datos corruptos o un almacenamiento que falla', () => {
    localStorage.setItem('split:a', '{no-json');
    expect(loadSplit('a')).toBeNull();
    localStorage.setItem('split:b', JSON.stringify({ savedAt: Date.now(), state: { mode: 'x' } }));
    expect(loadSplit('b')).toBeNull();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(() => saveSplit('a', newSplit())).not.toThrow();
  });

  it('descarta datos con una forma inesperada en lugar de romper la factura', () => {
    const good = newSplit();
    const bad = [
      { ...good, units: null },
      { ...good, units: { 'cafe:': [null] } },
      { ...good, units: { 'cafe:': 'p1' } },
      { ...good, equalParts: [null, null] },
      { ...good, equalParts: [] },
      { ...good, people: [{ method: 'cash' }] },
    ];
    for (const state of bad) {
      localStorage.setItem('split:a', JSON.stringify({ savedAt: Date.now(), state }));
      expect(loadSplit('a'), JSON.stringify(state)).toBeNull();
    }
    localStorage.setItem('split:a', JSON.stringify({ state: good }));
    expect(loadSplit('a')).toBeNull();
  });
});
