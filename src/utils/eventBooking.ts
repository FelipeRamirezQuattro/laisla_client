import type { Event } from '../types';

/** El día viene en `date` y la hora de Colombia (UTC-5, sin horario de verano) en `time`.
 *  El servidor aplica la misma regla. */
export function bookingClosed(event: Pick<Event, 'date' | 'time'>, now = new Date()): boolean {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(event.time);
  const clock = match ? `${match[1].padStart(2, '0')}:${match[2]}:00` : '23:59:59.999';
  return now >= new Date(`${event.date.slice(0, 10)}T${clock}-05:00`);
}
