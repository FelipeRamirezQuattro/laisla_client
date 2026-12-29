import { describe, expect, it } from 'vitest';
import { assertApiUrl, assertPage, isEmptyMenu } from '../../scripts/agent/guards.mjs';

const ok = { h1Count: 1, textLength: 500, failedRequests: [] as string[], menuImageCount: 0 };

describe('protecciones de la compilación', () => {
  it.each([undefined, '', 'http://localhost:4000/api', 'http://127.0.0.1:4000/api', '/api'])(
    'rechaza la API %s',
    (url) => expect(() => assertApiUrl(url)).toThrow(),
  );
  it('acepta la API de producción', () => {
    expect(() => assertApiUrl('https://api.osidesigner.com/api-filereport')).not.toThrow();
  });
  it('acepta una página completa', () => expect(() => assertPage('/menu', ok)).not.toThrow());
  it.each([
    ['sin h1', { ...ok, h1Count: 0 }],
    ['con dos h1', { ...ok, h1Count: 2 }],
    ['casi vacía', { ...ok, textLength: 12 }],
    ['con la API caída', { ...ok, failedRequests: ['500 /public/menu'] }],
  ])('rechaza una página %s', (_name, result) => expect(() => assertPage('/menu', result)).toThrow('/menu'));
  it('acepta poco texto cuando la carta son imágenes', () => {
    expect(() => assertPage('/menu', { ...ok, textLength: 12, menuImageCount: 2 })).not.toThrow();
  });
  it('distingue una carta vacía de una carta en imágenes', () => {
    expect(isEmptyMenu({})).toBe(true);
    expect(isEmptyMenu({ images: [] })).toBe(true);
    expect(isEmptyMenu({ images: [{ _id: 'a' }] })).toBe(false);
  });
});
