/**
 * @file Production build CSP compliance and self-hosted font verification over built frontend/dist.
 * @description Serves dist with exact vercel.json headers via confined fileStore gateway and verifies loaded woff2 fonts.
 * @module @necxchange/e2e/cspAndFonts
 */

import http from 'node:http';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { listFilesSyncInside, readFileSyncInside } from '../backend/src/db/fileStore.js';

const ROOT_DIR = process.cwd();
const DIST_REL = 'frontend/dist';

const MIME_MAP = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.woff', 'font/woff'],
  ['.svg', 'image/svg+xml'],
  ['.json', 'application/json; charset=utf-8'],
]);

function readStaticSecurityHeaders() {
  const raw = JSON.parse(readFileSyncInside(ROOT_DIR, 'vercel.json', 'utf8'));
  const headersList = raw.headers?.[0]?.headers || [];
  const headerMap = {};
  for (const item of headersList) {
    Object.assign(headerMap, { [item.key]: item.value });
  }
  return headerMap;
}

function loadDistFileMap() {
  const distBase = path.resolve(ROOT_DIR, DIST_REL);
  const files = listFilesSyncInside(distBase, '.');
  const fileMap = new Map();
  for (const relPath of files) {
    const cleanRel = relPath.replace(/\\/g, '/');
    fileMap.set(`/${cleanRel}`, {
      ext: path.extname(cleanRel).toLowerCase(),
      buf: readFileSyncInside(distBase, cleanRel, 'buffer'),
    });
  }
  return fileMap;
}

function startDistServer(securityHeaders, fileMap) {
  return new Promise((resolve) => {
    const indexAsset = fileMap.get('/index.html');
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      const asset = fileMap.get(cleanPath) || indexAsset;
      res.writeHead(200, {
        ...securityHeaders,
        'Content-Type': MIME_MAP.get(asset.ext) || 'application/octet-stream',
      });
      res.end(asset.buf);
    });
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, origin: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function readLoadedFontFamilies(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const loaded = [];
    for (const fontFace of document.fonts) {
      if (fontFace.status === 'loaded') {
        loaded.push(fontFace.family.replace(/['"]/g, ''));
      }
    }
    return Array.from(new Set(loaded));
  });
}

function assertCssNoDataFont(fileMap) {
  const cssEntries = [...fileMap.entries()].filter(([key]) => key.endsWith('.css'));
  expect(cssEntries.length).toBeGreaterThan(0);
  for (const [, entry] of cssEntries) {
    expect(entry.buf.toString('utf8')).not.toMatch(/data:(?:application\/font|font\/)/i);
  }
}

async function collectCspViolationsOnRoutes(page, origin, routes) {
  const cspViolations = [];
  for (const route of routes) {
    await page.goto(`${origin}${route}`, { waitUntil: 'networkidle' });
    const families = await readLoadedFontFamilies(page);
    expect(families.some((fam) => fam.includes('Plus Jakarta Sans'))).toBe(true);
    expect(families.some((fam) => fam.includes('Inter'))).toBe(true);
    const pageViolations = await page.evaluate(() => window.__cspErrors || []);
    cspViolations.push(...pageViolations);
  }
  return cspViolations;
}

test.describe('Step 4 Built CSP & Self-Hosted Font Compliance', () => {
  test('serves frontend/dist under strict vercel.json CSP with loaded Plus Jakarta Sans & Inter and zero data:font URIs', async ({
    browser,
  }) => {
    const fileMap = loadDistFileMap();
    assertCssNoDataFont(fileMap);

    const headers = readStaticSecurityHeaders();
    const { server, origin } = await startDistServer(headers, fileMap);
    const context = await browser.newContext();
    const page = await context.newPage();

    const loadedOrigins = new Set();
    await page.addInitScript(
      'window.__cspErrors=[];document.addEventListener("securitypolicyviolation",(e)=>window.__cspErrors.push(e.violatedDirective+":"+e.blockedURI));'
    );
    page.on('request', (req) => loadedOrigins.add(new URL(req.url()).origin));

    try {
      const cspViolations = await collectCspViolationsOnRoutes(page, origin, [
        '/',
        '/login',
        '/admin',
      ]);
      expect(cspViolations).toEqual([]);
      expect(Array.from(loadedOrigins)).toEqual([origin]);
    } finally {
      await context.close();
      await new Promise((done) => server.close(done));
    }
  });
});
