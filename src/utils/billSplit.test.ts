import { describe, expect, it } from 'vitest';
import type { OrderItem } from '../types';
import {
  addPerson, clearStalePaid, equalShares, newSplit, peopleShares, reconcileSplit,
  removePerson, setPartCount, splitLines, splitPayments, SplitState, toggleUnit,
} from './billSplit';

const item = (productId: string, quantity: number, unitPrice: number) =>
  ({ productId, productName: productId, quantity, unitPrice }) as OrderItem;
const lines = splitLines([item('cafe', 3, 5000), item('picada', 1, 20000), { ...item('regalo', 1, 0), complimentary: true }]);
const two = addPerson(addPerson({ ...newSplit(), mode: 'people' }), 'Ana'); // ids p1, p2

describe('billSplit', () => {
  it('agrupa y omite cortesías', () => {
    expect(lines.map((l) => [l.quantity, l.amount])).toEqual([[3, 15000], [1, 20000]]);
  });
  it('partes iguales suman el total', () => {
    expect(equalShares(10000, 3)).toEqual([3334, 3333, 3333]);
  });
  it('asigna por unidad y comparte una unidad', () => {
    let s = toggleUnit(two, 'cafe:', 0, 'p1');
    s = toggleUnit(s, 'picada:', 0, 'p1');
    s = toggleUnit(s, 'picada:', 0, 'p2');
    expect(peopleShares(s, lines)).toEqual({ amounts: { p1: 15000, p2: 10000 }, unassigned: 10000 });
  });
  it('una unidad entre tres no pierde pesos', () => {
    const three = addPerson(two);
    const one = splitLines([item('torta', 1, 10000)]);
    const s = ['p1', 'p2', 'p3'].reduce((acc, id) => toggleUnit(acc, 'torta:', 0, id), three);
    expect(Object.values(peopleShares(s, one).amounts)).toEqual([3334, 3333, 3333]);
  });
  it('quitar una persona deja sus unidades sin asignar', () => {
    const s = removePerson(toggleUnit(two, 'picada:', 0, 'p2'), 'p2');
    expect(peopleShares(s, lines).unassigned).toBe(35000);
  });
  it('reconcilia cantidades y productos quitados', () => {
    let s = toggleUnit(two, 'cafe:', 2, 'p1');
    s = toggleUnit(s, 'picada:', 0, 'p1');
    const next = reconcileSplit(s, splitLines([item('cafe', 2, 5000)]));
    expect(next.units).toEqual({ 'cafe:': [[], []] });
  });
  it('no hay pagos mientras quede algo sin asignar', () => {
    expect(splitPayments(toggleUnit(two, 'picada:', 0, 'p1'), 35000, lines)).toBeNull();
  });
  it('suma por método y omite a quien no debe nada', () => {
    const s: SplitState = { ...newSplit(), equalParts: [
      { method: 'cash', paid: false }, { method: 'nequi', paid: false }, { method: 'cash', paid: false }] };
    expect(splitPayments(s, 9000, lines)).toEqual([{ method: 'cash', amount: 6000 }, { method: 'nequi', amount: 3000 }]);
  });
  it('borra "pagó" solo donde cambió el monto', () => {
    const paid = setPartCount(newSplit(), 2);
    paid.equalParts[0].paid = true;
    expect(clearStalePaid(paid, setPartCount(paid, 3), 9000, lines).equalParts[0].paid).toBe(false);
    expect(clearStalePaid(paid, paid, 9000, lines).equalParts[0].paid).toBe(true);
  });
});
