import type { CafeTable } from '../types';

/** Mueve una mesa a la posición de otra de su misma zona; null si no cambia nada. */
export function moveTable(tables: CafeTable[], activeId: string, overId?: string) {
  const active = tables.find((table) => table._id === activeId);
  const over = tables.find((table) => table._id === overId);
  if (!active || !over || active === over || active.zone !== over.zone) return null;

  const zone = tables.filter((table) => table.zone === active.zone);
  const to = zone.indexOf(over);
  zone.splice(zone.indexOf(active), 1);
  zone.splice(to, 0, active);

  let next = 0;
  return {
    tables: tables.map((table) => (table.zone === active.zone ? zone[next++] : table)),
    zoneIds: zone.map((table) => table._id),
  };
}
