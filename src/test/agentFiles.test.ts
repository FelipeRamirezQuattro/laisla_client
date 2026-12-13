import { describe, expect, it } from 'vitest';
import business from '../config/business.json';
import pages from '../config/publicPages.json';
import { renderRobots, renderSitemap, renderLlms, renderJsonLd, injectHead } from '../../scripts/agent/files.mjs';

const shell = `<!doctype html><html lang="es"><head><meta name="description"
  content="vieja" /><title>La Isla Café</title></head><body><div id="root"></div></body></html>`;

describe('archivos para agentes', () => {
  it('robots.txt declara permisos, sitemap y protege el admin', () => {
    const txt = renderRobots(business);
    expect(txt).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=no');
    expect(txt).toContain('Sitemap: https://laislacafepicnic.com/sitemap.xml');
    expect(txt).toContain('Disallow: /admin');
  });

  it('sitemap.xml lista las nueve páginas', () => {
    const xml = renderSitemap(business, pages);
    expect(xml.match(/<loc>/g)).toHaveLength(9);
    expect(xml).toContain('<loc>https://laislacafepicnic.com/menu</loc>');
  });

  it('llms.txt sigue el formato', () => {
    const txt = renderLlms(business, pages);
    expect(txt.startsWith('# ')).toBe(true);
    expect(txt).toMatch(/^> .+/m);
    expect(txt.match(/\]\(https:\/\/laislacafepicnic\.com[^)]*\)/g)).toHaveLength(9);
  });

  it('JSON-LD describe el negocio y el sitio', () => {
    const graph = (renderJsonLd(business) as { '@graph': Record<string, any>[] })['@graph'];
    const cafe = graph.find((n) => n['@type'] === 'CafeOrCoffeeShop')!;
    expect(cafe.address.streetAddress).toContain('Cra 4C # 41-25');
    expect(cafe.telephone).toBe('+573118638163');
    expect(cafe.email).toBe('hola@laislacafepicnic.com');
    expect(cafe.openingHoursSpecification.dayOfWeek).toHaveLength(6);
    expect(cafe.openingHoursSpecification.dayOfWeek).not.toContain('Sunday');
    expect(cafe.openingHoursSpecification.opens).toBe('14:00');
    expect(cafe.openingHoursSpecification.closes).toBe('21:00');
    expect(cafe.sameAs).toEqual([
      'https://www.instagram.com/laislacafepicnic',
      'https://www.tiktok.com/@laislacafepicnic',
    ]);
    expect(graph.some((n) => n['@type'] === 'WebSite')).toBe(true);
  });

  it('injectHead deja un solo título, descripción y canonical', () => {
    const page = pages.find((p) => p.path === '/menu')!;
    const html = injectHead(shell, page, business);
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain(`<title>${page.title}</title>`);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html).not.toContain('vieja');
    expect(html).toContain('<link rel="canonical" href="https://laislacafepicnic.com/menu"');
    expect(html).toContain('application/ld+json');
  });
});
