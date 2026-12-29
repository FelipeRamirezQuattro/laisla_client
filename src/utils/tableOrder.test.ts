import { describe, expect, it } from 'vitest';
import type { CafeTable } from '../types';
import { moveTable } from './tableOrder';

const t = (_id: string, zone: string) => ({ _id, zone }) as CafeTable;
const tables = [t('a', 'x'), t('z', 'y'), t('b', 'x'), t('c', 'x')];

describe('moveTable', () => {
  it('mueve dentro de la zona sin tocar las otras', () => {
    const result = moveTable(tables, 'c', 'a');
    expect(result?.tables.map((table) => table._id)).toEqual(['c', 'z', 'a', 'b']);
    expect(result?.zoneIds).toEqual(['c', 'a', 'b']);
  });
  it('no hace nada entre zonas, sobre sí misma o sin destino', () => {
    expect(moveTable(tables, 'a', 'z')).toBeNull();
    expect(moveTable(tables, 'a', 'a')).toBeNull();
    expect(moveTable(tables, 'a', undefined)).toBeNull();
  });
});
