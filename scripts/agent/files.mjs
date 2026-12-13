// Funciones puras que generan los archivos que leen los agentes de IA.
export const pageUrl = (business, path) => business.origin + path;

export const renderRobots = (business) => `User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /admin

Sitemap: ${business.origin}/sitemap.xml
`;

export const renderSitemap = (business, pages) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${pageUrl(business, p.path)}</loc></url>`).join('\n')}
</urlset>
`;

export const renderLlms = (business, pages) => `# ${business.name}

> ${business.description}

Dirección: ${business.address.street}, ${business.address.locality}, ${business.address.region}.
Horario: lunes a sábado, de 2 a 9 pm. Teléfono: ${business.phone}. Correo: ${business.email}.

## Páginas
${pages.map((p) => `- [${p.title}](${pageUrl(business, p.path)}): ${p.description}`).join('\n')}
`;

export const renderJsonLd = (business) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CafeOrCoffeeShop',
      '@id': `${business.origin}/#business`,
      name: business.name,
      description: business.description,
      url: `${business.origin}/`,
      image: `${business.origin}/images/brand/logo-principal-color.png`,
      telephone: business.phone,
      email: business.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: business.address.street,
        addressLocality: business.address.locality,
        addressRegion: business.address.region,
        addressCountry: business.address.country,
      },
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: business.hours.days,
        opens: business.hours.opens,
        closes: business.hours.closes,
      },
      hasMenu: `${business.origin}/menu`,
      acceptsReservations: true,
      sameAs: business.sameAs,
    },
    {
      '@type': 'WebSite',
      '@id': `${business.origin}/#website`,
      url: `${business.origin}/`,
      name: business.name,
      inLanguage: 'es-CO',
      publisher: { '@id': `${business.origin}/#business` },
    },
  ],
});

const attr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function injectHead(html, page, business) {
  const head = [
    `<title>${attr(page.title)}</title>`,
    `<meta name="description" content="${attr(page.description)}" />`,
    `<link rel="canonical" href="${pageUrl(business, page.path)}" />`,
    `<link rel="alternate" type="text/markdown" href="${page.path === '/' ? '/index.md' : `${page.path}.md`}" />`,
    `<script type="application/ld+json">${JSON.stringify(renderJsonLd(business)).replace(/</g, '\\u003c')}</script>`,
  ].join('\n');
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/?>/i, '')
    .replace(/<link\s+rel="canonical"[\s\S]*?\/?>/gi, '')
    .replace('</head>', () => `${head}\n</head>`);
}
