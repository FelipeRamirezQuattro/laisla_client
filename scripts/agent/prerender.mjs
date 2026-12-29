// Genera HTML y Markdown de las páginas públicas sobre el resultado de `vite build`.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, preview } from 'vite';
import { chromium } from '@playwright/test';
import { injectHead, renderLlms, renderRobots, renderSitemap } from './files.mjs';
import { assertApiUrl, assertPage, isEmptyMenu } from './guards.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dist = join(root, 'dist');
const readJson = async (file) => JSON.parse(await readFile(join(root, 'src/config', file), 'utf8'));

const apiUrl = loadEnv('production', root).VITE_API_BASE_URL;
assertApiUrl(apiUrl);
if (process.argv.includes('--check')) process.exit(0);

const business = await readJson('business.json');
const pages = await readJson('publicPages.json');
const shell = await readFile(join(dist, 'index.html'), 'utf8');
if (!shell.includes('<div id="root"></div>')) throw new Error('dist/index.html ya fue generado: compila de nuevo');

const server = await preview({ root, preview: { host: '127.0.0.1', port: 4174, strictPort: true } });
const origin = 'http://127.0.0.1:4174';
const browser = await chromium.launch();
const output = new Map();

// Se ejecuta dentro del navegador: convierte el contenido visible en Markdown.
function toMarkdown(siteOrigin) {
  const skip = 'script,style,svg,iframe,form,button,input,select,textarea,[aria-hidden="true"]';
  const block = /^(DIV|SECTION|ARTICLE|P|UL|OL|NAV|FOOTER|HEADER|MAIN|FIGURE|TABLE|TR|BR)$/;
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent.replace(/\s+/g, ' ');
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(skip)) return '';
    const inner = [...node.childNodes].map(walk).join('');
    const text = inner.trim();
    const heading = /^H([1-6])$/.exec(node.tagName);
    if (heading) return text ? `\n\n${'#'.repeat(Number(heading[1]))} ${text.replace(/\s+/g, ' ')}\n\n` : '';
    if (node.tagName === 'A') {
      const href = node.getAttribute('href');
      if (!href || !text || href.startsWith('#')) return inner;
      return ` [${text.replace(/\s+/g, ' ')}](${href.startsWith('/') ? siteOrigin + href : href}) `;
    }
    if (node.tagName === 'LI') return text ? `\n- ${text}` : '';
    if (block.test(node.tagName)) return `\n${inner}\n`;
    return ` ${inner} `;
  };
  return ['main', 'footer']
    .map((selector) => document.querySelector(selector))
    .filter(Boolean)
    .map(walk)
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}

async function render(path) {
  const page = await browser.newPage({ locale: 'es-CO', timezoneId: 'America/Bogota' });
  const failedRequests = [];
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.startsWith(origin)) return route.continue();
    if (!url.startsWith(apiUrl)) return route.abort(); // Turnstile, Maps, fuentes, etc.
    try {
      // La API valida el origen, así que se pide como el sitio real.
      const response = await route.fetch({ headers: { ...route.request().headers(), origin: business.origin } });
      if (!response.ok()) failedRequests.push(`${response.status()} ${url}`);
      else if (url.endsWith('/public/menu') && isEmptyMenu(await response.json())) {
        failedRequests.push(`carta vacía ${url}`);
      }
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' },
      });
    } catch (error) {
      failedRequests.push(`${error.message.split('\n')[0]} ${url}`);
      await route.abort();
    }
  });
  await page.goto(origin + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('main h1', { timeout: 15000 }).catch(() => {});
  const result = await page.evaluate(() => ({
    h1Count: document.querySelectorAll('h1').length,
    menuImageCount: document.querySelectorAll('[data-menu-image]').length,
    textLength: (document.querySelector('main')?.innerText ?? '').trim().length,
  }));
  const markdown = await page.evaluate(toMarkdown, business.origin);
  const body = await page.evaluate(() => {
    document.querySelectorAll('#root script').forEach((node) => node.remove());
    return document.getElementById('root').innerHTML;
  });
  await page.close();
  return { ...result, failedRequests, markdown, body };
}

const withBody = (html, body) => html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
const fileName = (path) => (path === '/' ? 'index' : path.slice(1));

try {
  for (const page of pages) {
    const result = await render(page.path);
    assertPage(page.path, result);
    output.set(`${fileName(page.path)}.html`, withBody(injectHead(shell, page, business), result.body));
    output.set(`${fileName(page.path)}.md`, result.markdown);
    console.log(`${page.path.padEnd(34)} ${result.textLength} caracteres de texto`);
  }
  const missing = await render('/__no-existe');
  const notFoundHead = shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>Página no encontrada — ${business.name}</title>`)
    .replace('</head>', '<meta name="robots" content="noindex" />\n</head>');
  output.set('404.html', withBody(notFoundHead, missing.body));
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}

// Se escribe al final: antes, el servidor de vista previa debe seguir sirviendo el HTML original.
output.set('app.html', shell);
output.set('robots.txt', renderRobots(business));
output.set('sitemap.xml', renderSitemap(business, pages));
output.set('llms.txt', renderLlms(business, pages));
for (const [name, content] of output) {
  await mkdir(dirname(join(dist, name)), { recursive: true });
  await writeFile(join(dist, name), content);
}
// Las reglas van al final: solo con todas las páginas escritas es seguro activarlas.
await copyFile(join(root, 'scripts/agent/htaccess'), join(dist, '.htaccess'));
console.log(`Listo: ${output.size} archivos en dist/`);
