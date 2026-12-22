import assert from 'node:assert/strict';
import {copyFile, mkdir, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';

const source = path.resolve(process.argv[2] ?? 'dist/index.html');
const output = path.join(tmpdir(), 'character-atelier-standalone-checks');
await mkdir(output, {recursive: true});
const singleFile = path.join(output, 'Atelier.html');
await copyFile(source, singleFile);
const html = await readFile(singleFile);
const browser = await chromium.launch({headless: true,
  ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
let server;
try {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}, offline: true});
  // A self-contained build must not even try to fetch models over file://.
  await context.addInitScript(() => { window.fetch = () => { throw new Error('Standalone must not fetch assets'); }; });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  await page.goto(pathToFileURL(singleFile).href);
  await page.waitForSelector('body[data-ready="true"]', {timeout: 45000});
  assert.equal(await page.locator('script[type="module"],script[type="importmap"],link[rel="stylesheet"]').count(), 0);
  await page.screenshot({path: path.join(output, 'offline-body.png')});
  await page.getByRole('tab', {name: 'Стиль', exact: true}).click();
  await page.getByRole('button', {name: 'Коса', exact: true}).click();
  await page.getByRole('tab', {name: 'Тату', exact: true}).click();
  await page.getByRole('button', {name: 'Киберсхема', exact: true}).click();
  await page.getByRole('button', {name: 'Цвет чернил: Кобальт', exact: true}).click();
  await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
  await page.getByRole('button', {name: 'Повседневный', exact: true}).click();
  await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
  await page.getByRole('button', {name: 'Гротеск', exact: true}).click();
  await page.getByRole('button', {name: 'Широкая улыбка', exact: true}).click();
  assert.equal(await page.locator('#control-deformationStrength').inputValue(), '6');
  await page.locator('#undo').click();
  assert.equal(await page.locator('#control-mouthWidth').inputValue(), '0');
  await page.locator('#redo').click();
  assert.equal(await page.locator('#control-mouthWidth').inputValue(), '100');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise;
  const pngPath = path.join(output, 'offline-export.png');
  await download.saveAs(pngPath);
  const png = await readFile(pngPath);
  assert.equal(png.readUInt32BE(16), 2048);
  assert.ok(png.length > 100000);
  await page.screenshot({path: path.join(output, 'offline-customized.png')});
  await page.locator('[data-head="robot"]').click();
  await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
  await page.getByRole('button', {name: 'Гранёная', exact: true}).click();
  await page.getByRole('button', {name: 'Антенны', exact: true}).click();
  await page.getByRole('button', {name: 'Линзы', exact: true}).click();
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log('PASS single copied HTML opens via file:// offline, customizes and exports PNG without CORS errors');
  await context.close();

  // Model the repository subpath used by a GitHub Pages project site.
  server = createServer((request, response) => {
    if (request.url !== '/character-atelier/index.html') { response.writeHead(404); response.end(); return; }
    response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); response.end(html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const web = await browser.newContext({viewport: {width: 1280, height: 900}});
  const webPage = await web.newPage();
  const webErrors = [], extraRequests = [];
  webPage.on('pageerror', e => webErrors.push(e.message));
  webPage.on('request', r => { if (r.resourceType() !== 'document' && /^https?:/.test(r.url())) extraRequests.push(r.url()); });
  await webPage.goto(`http://127.0.0.1:${address.port}/character-atelier/index.html`);
  await webPage.waitForSelector('body[data-ready="true"]', {timeout: 45000});
  assert.deepEqual(webErrors, []); assert.deepEqual(extraRequests, []);
  console.log('PASS same HTML works under a GitHub Pages style repository subpath with no other files');
  console.log('Artifacts:', output);
  await web.close();
} finally {
  await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
}
