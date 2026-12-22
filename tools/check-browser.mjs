// Browser integration checks for the standalone character editor.
// Start the HTTP server documented in ../README.md before running this file.
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from '@playwright/test';
import {HAIRSTYLES, ROBOT_OPTIONS, TATTOOS, TATTOO_PLACES} from '../src/state.mjs';

const url = process.env.ATELIER_URL ?? 'http://127.0.0.1:8765/index.html';
const origin = new URL(url).origin;
const output = process.env.ATELIER_ARTIFACTS ?? path.join(tmpdir(), 'character-atelier-checks');
await mkdir(output, {recursive: true});
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const passed = [];
async function check(name, fn) {
  await fn();
  passed.push(name);
  console.log('PASS', name);
}
async function settled(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function setRange(page, key, value) {
  const input = page.locator(`[data-parameter="${key}"]`);
  await input.evaluate((element, v) => { element.value = v; element.dispatchEvent(new Event('input', {bubbles: true})); }, value);
  await settled(page);
}
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
try {
  const context = await browser.newContext({viewport: {width: 1440, height: 1000}, reducedMotion: 'reduce'});
  const page = await context.newPage();
  const errors = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', route => {
    const requestUrl = route.request().url();
    if (requestUrl.startsWith('http') && new URL(requestUrl).origin !== origin) {
      external.push(requestUrl);
      return route.abort();
    }
    return route.continue();
  });
  await check('offline assets load, controls enable, WebGL frame renders', async () => {
    await page.goto(url);
    await page.waitForSelector('body[data-ready="true"]', {timeout: 30000});
    await assert.doesNotReject(() => page.getByRole('button', {name: 'Сохранить образ', exact: false}).waitFor());
    assert.equal(await page.locator('#export').isEnabled(), true);
    assert.equal(await page.locator('#scene canvas').count(), 1);
    const bytes = await page.locator('#scene canvas').screenshot();
    assert.ok(bytes.length > 20000);
    await page.screenshot({path: path.join(output, 'body.png'), fullPage: true});
  });
  await check('body controls change the rendered character, preset and reset restore values', async () => {
    const before = hash(await page.locator('#scene canvas').screenshot());
    await setRange(page, 'hips', 100);
    assert.equal(await page.locator('#value-hips').textContent(), '100');
    const after = hash(await page.locator('#scene canvas').screenshot());
    assert.notEqual(after, before);
    await page.locator('[data-preset="athletic"]').click();
    assert.equal(await page.locator('#control-height').inputValue(), '174');
    await page.locator('#reset-section').click();
    assert.equal(await page.locator('#control-height').inputValue(), '168');
    assert.equal(await page.locator('#control-hips').inputValue(), '0');
  });
  await check('every body and face slider renders at both limits and in combined extremes', async () => {
    for (const section of ['Тело', 'Лицо']) {
      await page.getByRole('tab', {name: section, exact: true}).click();
      await page.getByRole('button', {name: section === 'Тело' ? 'Персонаж целиком' : 'Приблизить лицо', exact: true}).click();
      const controls = await page.locator('[role="tabpanel"]:not([hidden]) input').evaluateAll(elements => elements.map(e => ({key: e.dataset.parameter, min: e.min, max: e.max, initial: e.value})));
      for (const control of controls) {
        for (const value of [control.min, control.max]) {
          await setRange(page, control.key, value);
          await page.locator('#scene canvas').screenshot({path: path.join(output, `extreme-${control.key}-${value}.png`)});
        }
        await setRange(page, control.key, control.initial);
      }
      for (const limit of ['min', 'max']) {
        for (const control of controls) await setRange(page, control.key, control[limit]);
        await page.locator('#scene canvas').screenshot({path: path.join(output, `combined-${section}-${limit}.png`)});
      }
      await page.locator('#reset-section').click();
    }
  });
  await check('face deformation, symmetric eyes and head restoration', async () => {
    await page.getByRole('button', {name: 'Приблизить лицо', exact: true}).click();
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    await settled(page);
    const before = hash(await page.locator('#scene canvas').screenshot());
    await setRange(page, 'noseWidth', 100);
    await setRange(page, 'jaw', -60);
    await setRange(page, 'eyeDistance', 45);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), before);
    await page.screenshot({path: path.join(output, 'face.png'), fullPage: true});
    await page.locator('[data-head="robot"]').click();
    await settled(page);
    assert.equal(await page.locator('#control-noseWidth').count(), 0);
    assert.equal(await page.getByRole('button', {name: 'Керамика', exact: true}).count(), 1);
    const robot = hash(await page.locator('#scene canvas').screenshot());
    await page.getByRole('button', {name: 'Керамика', exact: true}).click();
    await page.getByRole('button', {name: 'Цвет оболочки: Золото', exact: true}).click();
    await page.getByRole('button', {name: 'Свечение визора: Синий', exact: true}).click();
    await settled(page);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), robot);
    await page.screenshot({path: path.join(output, 'robot.png'), fullPage: true});
    await page.getByRole('button', {name: 'Вид сбоку', exact: true}).click();
    await settled(page);
    await page.screenshot({path: path.join(output, 'robot-profile.png'), fullPage: true});
    await page.locator('[data-head="human"]').click();
    assert.equal(await page.locator('#control-noseWidth').inputValue(), '100');
    assert.equal(await page.locator('#control-jaw').inputValue(), '-60');
    await page.locator('#reset-section').click();
    assert.equal(await page.locator('#control-noseWidth').inputValue(), '0');
  });
  await check('grotesque mode amplifies actual geometry while natural mode retains parameter values', async () => {
    await page.locator('#reset-all').click();
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    assert.equal(await page.locator('#panel-face input[type="range"]').count(), 36);
    await setRange(page, 'noseDepth', 100);
    const natural = hash(await page.locator('#scene canvas').screenshot());
    await page.getByRole('button', {name: 'Гротеск', exact: true}).click();
    await setRange(page, 'deformationStrength', 6);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), natural);
    await page.screenshot({path: path.join(output, 'grotesque-nose.png'), fullPage: true});
    await page.getByRole('button', {name: 'Естественный', exact: true}).click();
    await settled(page);
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '100');
    assert.equal(hash(await page.locator('#scene canvas').screenshot()), natural);
    await page.locator('#reset-all').click();
  });
  await check('grotesque presets and simultaneous facial extremes render without WebGL errors', async () => {
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    await page.getByRole('button', {name: 'Гротеск', exact: true}).click();
    const frames = new Set();
    for (const [key, name] of [['longnose', 'Длинноносый'], ['grin', 'Широкая улыбка'], ['elf', 'Эльф']]) {
      await page.getByRole('button', {name, exact: true}).click();
      await settled(page);
      assert.equal(await page.locator('#control-deformationStrength').inputValue(), '6');
      frames.add(hash(await page.locator('#scene canvas').screenshot()));
      await page.screenshot({path: path.join(output, `grotesque-${key}.png`), fullPage: true});
    }
    assert.equal(frames.size, 3);
    const keys = await page.locator('#panel-face input[type="range"]').evaluateAll(elements => elements.map(e => e.dataset.parameter));
    for (const value of [-100, 100]) {
      for (const key of keys) await setRange(page, key, value);
      await page.locator('#scene canvas').screenshot({path: path.join(output, `grotesque-combined-${value}.png`)});
    }
    await page.locator('#reset-all').click();
  });
  await check('one slider gesture is one undo step; redo, keyboard and full reset restore appearance', async () => {
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    await page.getByRole('button', {name: 'Гротеск', exact: true}).click();
    await setRange(page, 'deformationStrength', 6);
    await page.locator('#control-deformationStrength').dispatchEvent('change');
    for (const value of [10, 40, 90]) await setRange(page, 'noseDepth', value);
    await page.locator('#control-noseDepth').dispatchEvent('change');
    await page.locator('#undo').click();
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '0');
    assert.equal(await page.locator('#control-deformationStrength').inputValue(), '6');
    await page.locator('#redo').click();
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '90');
    for (const value of [20, 70]) await setRange(page, 'noseDepth', value);
    await page.locator('#control-noseDepth').dispatchEvent('change');
    await page.keyboard.press('Control+z');
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '90');
    await page.keyboard.press('Control+Shift+z');
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '70');
    await page.locator('#reset-all').click();
    assert.equal(await page.getByRole('button', {name: 'Естественный', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('#undo').click();
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    assert.equal(await page.locator('#control-noseDepth').inputValue(), '70');
    assert.equal(await page.getByRole('button', {name: 'Гротеск', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('#reset-all').click();
  });
  await check('all hair styles, skin, iris and hair colors render', async () => {
    await page.getByRole('button', {name: 'Приблизить лицо', exact: true}).click();
    await page.getByRole('tab', {name: 'Стиль', exact: true}).click();
    for (const [, name] of HAIRSTYLES) {
      await page.getByRole('button', {name, exact: true}).click();
      await settled(page);
      assert.equal(await page.getByRole('button', {name, exact: true}).getAttribute('aria-pressed'), 'true');
      await page.screenshot({path: path.join(output, `hair-${name}.png`), fullPage: true});
    }
    const before = hash(await page.locator('#scene canvas').screenshot());
    await page.getByRole('button', {name: 'Оттенок кожи: Смуглый', exact: true}).click();
    await page.getByRole('button', {name: 'Цвет глаз: Голубой', exact: true}).click();
    await page.getByRole('button', {name: 'Цвет волос: Серебро', exact: true}).click();
    await settled(page);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), before);
    await page.screenshot({path: path.join(output, 'colors.png'), fullPage: true});
  });
  await check('robot head shapes, eye modules, side modules and mouth panels change the 3D model', async () => {
    await page.locator('#reset-all').click();
    await page.locator('[data-head="robot"]').click();
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    for (const [key, option] of Object.entries(ROBOT_OPTIONS)) {
      const frames = new Set();
      for (const [value, name] of option.items) {
        await page.getByRole('button', {name, exact: true}).click();
        await settled(page);
        frames.add(hash(await page.locator('#scene canvas').screenshot()));
        assert.equal(await page.locator(`[data-parameter="${key}"][data-value="${value}"]`).getAttribute('aria-pressed'), 'true');
      }
      assert.equal(frames.size, option.items.length, key);
    }
    await page.screenshot({path: path.join(output, 'robot-modules.png'), fullPage: true});
    await page.locator('[data-head="human"]').click();
    await page.locator('[data-head="robot"]').click();
    assert.equal(await page.getByRole('button', {name: 'Гладкая', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('#reset-all').click();
  });
  await check('tattoo patterns render on skin, accept color/size/opacity and reset', async () => {
    await page.getByRole('tab', {name: 'Тату', exact: true}).click();
    await page.getByRole('button', {name: 'Молния', exact: true}).click();
    await settled(page);
    const frames = new Set();
    for (const [key, name] of TATTOOS.filter(([key]) => key !== 'none')) {
      await page.getByRole('button', {name, exact: true}).click();
      await settled(page);
      frames.add(hash(await page.locator('#scene canvas').screenshot()));
      await page.screenshot({path: path.join(output, `tattoo-${key}.png`), fullPage: true});
    }
    assert.equal(frames.size, 5);
    await page.getByRole('button', {name: 'Цвет чернил: Кобальт', exact: true}).click();
    await setRange(page, 'tattooSize', 70);
    await setRange(page, 'tattooOpacity', 60);
    assert.equal(await page.locator('#value-tattooSize').textContent(), '70 %');
    await page.locator('#reset-section').click();
    assert.equal(await page.getByRole('button', {name: 'Без татуировок', exact: true}).getAttribute('aria-pressed'), 'true');
  });
  await check('every tattoo location produces a nonempty atlas and clothing occludes body ink', async () => {
    const coverage = await page.evaluate(async places => {
      const {paintTattooAtlas} = await import('./src/tattoos.mjs');
      const {initialState} = await import('./src/state.mjs');
      const data = await (await fetch('./src/assets/female.json')).json();
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
      return places.map(place => {
        paintTattooAtlas(data, {...initialState(), tattoo: 'bolt', tattooPlace: place}, canvas);
        const pixels = canvas.getContext('2d').getImageData(0, 0, 1024, 1024).data;
        let count = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) count++;
        return [place, count];
      });
    }, TATTOO_PLACES.map(([key]) => key));
    assert.ok(coverage.every(([, count]) => count > 10), JSON.stringify(coverage));
    await page.getByRole('button', {name: 'Персонаж целиком', exact: true}).click();
    await page.getByRole('tab', {name: 'Тату', exact: true}).focus();
    await page.getByRole('tab', {name: 'Тату', exact: true}).hover();
    await settled(page);
    const before = hash(await page.locator('#scene canvas').screenshot());
    await page.getByRole('button', {name: 'Молния', exact: true}).click();
    await page.getByRole('button', {name: 'Плечо', exact: true}).click();
    await page.getByRole('tab', {name: 'Тату', exact: true}).focus();
    await page.getByRole('tab', {name: 'Тату', exact: true}).hover();
    await settled(page);
    assert.equal(hash(await page.locator('#scene canvas').screenshot()), before, 'a covered shoulder must not show tattoo ink through the suit');
    await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
    await page.getByRole('button', {name: 'Без одежды', exact: true}).click();
    await page.getByRole('tab', {name: 'Тату', exact: true}).click();
    await page.screenshot({path: path.join(output, 'tattoo-shoulder.png'), fullPage: true});
    await page.locator('#reset-all').click();
  });
  await check('wardrobe presets render actual garments and retain body/face settings', async () => {
    await page.locator('#reset-all').click();
    await setRange(page, 'hips', 35);
    await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
    await setRange(page, 'noseWidth', -25);
    await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
    assert.equal(await page.locator('[data-outfit="suit"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-outfit="nude"]').getAttribute('aria-pressed'), 'false');
    const frames = new Set();
    for (const [key, name] of [['casual', 'Повседневный'], ['sport', 'Спортивный'], ['classic', 'Классический']]) {
      await page.getByRole('button', {name, exact: true}).click();
      await settled(page);
      assert.equal(await page.locator(`[data-outfit="${key}"]`).getAttribute('aria-pressed'), 'true');
      frames.add(hash(await page.locator('#scene canvas').screenshot()));
      await page.screenshot({path: path.join(output, `wardrobe-${key}.png`), fullPage: true});
      await page.getByRole('tab', {name: 'Тело', exact: true}).click();
      assert.equal(await page.locator('#control-hips').inputValue(), '35');
      await page.getByRole('tab', {name: 'Лицо', exact: true}).click();
      assert.equal(await page.locator('#control-noseWidth').inputValue(), '-25');
      await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
    }
    assert.equal(frames.size, 3);
  });
  await check('tops, bottoms, footwear and their colors can be selected independently', async () => {
    await page.getByRole('button', {name: 'Футболка', exact: true}).click();
    await page.getByRole('button', {name: 'Джинсы', exact: true}).click();
    await page.getByRole('button', {name: 'Без обуви', exact: true}).click();
    const before = hash(await page.locator('#scene canvas').screenshot());
    await page.getByRole('button', {name: 'Цвет верха: Бордовый', exact: true}).click();
    await page.getByRole('button', {name: 'Цвет низа: Графит', exact: true}).click();
    await page.getByRole('button', {name: 'Туфли', exact: true}).click();
    await page.getByRole('button', {name: 'Цвет обуви: Графит', exact: true}).click();
    await settled(page);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), before);
    assert.equal(await page.getByRole('button', {name: 'Футболка', exact: true}).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', {name: 'Джинсы', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.screenshot({path: path.join(output, 'wardrobe-mixed.png'), fullPage: true});
    await page.locator('#randomize').click();
    assert.equal(await page.getByRole('button', {name: 'Футболка', exact: true}).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', {name: 'Джинсы', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('[data-head="robot"]').click();
    assert.equal(await page.getByRole('button', {name: 'Футболка', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('[data-head="human"]').click();
  });
  await check('explicit undressing renders bare skin, exports PNG, and reset restores coverage', async () => {
    await page.getByRole('button', {name: 'Без одежды', exact: true}).click();
    await settled(page);
    for (const key of ['top', 'bottom', 'footwear']) {
      assert.equal(await page.locator(`[data-parameter="${key}"][data-value="none"]`).getAttribute('aria-pressed'), 'true');
    }
    const nude = hash(await page.locator('#scene canvas').screenshot());
    await page.screenshot({path: path.join(output, 'wardrobe-nude.png'), fullPage: true});
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export').click();
    await (await downloadPromise).saveAs(path.join(output, 'wardrobe-nude.png-export.png'));
    await page.locator('#reset-section').click();
    await settled(page);
    assert.notEqual(hash(await page.locator('#scene canvas').screenshot()), nude);
    assert.equal(await page.locator('[data-outfit="suit"]').getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', {name: 'Без верха', exact: true}).click();
    assert.equal(await page.getByRole('button', {name: 'Легинсы костюма', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.locator('#reset-all').click();
  });
  await check('garments follow combined body extremes without WebGL errors', async () => {
    for (const outfit of ['Повседневный', 'Спортивный', 'Классический']) {
      await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
      await page.getByRole('button', {name: outfit, exact: true}).click();
      await page.getByRole('tab', {name: 'Тело', exact: true}).click();
      for (const value of [-100, 100]) {
        for (const key of ['weight', 'muscle', 'chest', 'waist', 'hips', 'legs']) await setRange(page, key, value);
        await page.locator('#scene canvas').screenshot({path: path.join(output, `wardrobe-extreme-${outfit}-${value}.png`)});
      }
      await page.locator('#reset-section').click();
    }
    await page.locator('#reset-all').click();
  });
  await check('camera keyboard, tabs keyboard and light controls work', async () => {
    const canvas = page.locator('#scene canvas');
    const before = hash(await canvas.screenshot());
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('+');
    await page.keyboard.press('Shift+ArrowUp');
    await settled(page);
    assert.notEqual(hash(await canvas.screenshot()), before);
    await page.getByRole('button', {name: 'Холодный свет', exact: true}).click();
    assert.equal(await page.getByRole('button', {name: 'Холодный свет', exact: true}).getAttribute('aria-pressed'), 'true');
    await page.getByRole('tab', {name: 'Стиль', exact: true}).focus();
    await page.keyboard.press('End');
    assert.equal(await page.getByRole('tab', {name: 'Одежда', exact: true}).getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Home');
    assert.equal(await page.getByRole('tab', {name: 'Тело', exact: true}).getAttribute('aria-selected'), 'true');
  });
  await check('randomization and full reset restore the starting image', async () => {
    await page.locator('#randomize').click();
    await settled(page);
    await page.locator('#reset-all').click();
    await settled(page);
    assert.equal(await page.locator('#control-height').inputValue(), '168');
    assert.equal(await page.locator('[data-head="human"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-light="studio"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-preset="balanced"]').getAttribute('aria-pressed'), 'true');
  });
  await check('PNG is nonempty, opaque, 2048px wide and matches viewport ratio', async () => {
    const canvasBox = await page.locator('#scene canvas').boundingBox();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export').click();
    const download = await downloadPromise;
    const filename = path.join(output, 'character.png');
    await download.saveAs(filename);
    const bytes = await readFile(filename);
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), 2048);
    assert.equal(bytes.readUInt32BE(20), Math.round(2048 * canvasBox.height / canvasBox.width));
    assert.ok(bytes.length > 100000);
    const pixels = await page.evaluate(async base64 => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + base64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 64, 64);
      const data = ctx.getImageData(0, 0, 64, 64).data;
      let opaque = true;
      const colors = new Set();
      for (let i = 0; i < data.length; i += 4) {
        opaque &&= data[i + 3] === 255;
        colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      }
      return {opaque, colors: colors.size};
    }, bytes.toString('base64'));
    assert.equal(pixels.opaque, true);
    assert.ok(pixels.colors > 100, 'export must contain a rendered character, not just the background');
    assert.equal(await page.locator('#export').isEnabled(), true);
    const size = await page.locator('#scene canvas').boundingBox();
    assert.equal(size.width, canvasBox.width);
    assert.equal(size.height, canvasBox.height);
  });
  await check('failed PNG export reports an error and permits retry', async () => {
    await page.evaluate(() => {
      const canvas = document.querySelector('#scene canvas');
      const original = canvas.toBlob;
      canvas.toBlob = function(callback) { this.toBlob = original; callback(null); };
    });
    await page.locator('#export').click();
    await page.getByRole('status').filter({hasText: 'Не удалось сохранить PNG'}).waitFor();
    assert.equal(await page.locator('#export').isEnabled(), true);
    const retry = page.waitForEvent('download');
    await page.locator('#export').click();
    assert.equal((await retry).suggestedFilename(), 'atelier-human.png');
  });
  await check('375px mobile layout does not overflow and retains controls', async () => {
    await page.setViewportSize({width: 375, height: 812});
    await settled(page);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await page.getByRole('tab', {name: 'Тело', exact: true}).isVisible(), true);
    await page.getByRole('tab', {name: 'Одежда', exact: true}).click();
    await page.getByRole('button', {name: 'Спортивный', exact: true}).click();
    await page.screenshot({path: path.join(output, 'mobile.png'), fullPage: true});
    assert.equal(errors.length, 0, errors.join('\n'));
    assert.deepEqual(external, []);
  });
  await context.close();
  await check('missing asset disables export; retry loads a fresh scene', async () => {
    const c = await browser.newContext();
    const p = await c.newPage();
    const pattern = '**/assets/female.json';
    await p.route(pattern, route => route.fulfill({status: 404, body: 'missing'}));
    await p.goto(url);
    await p.getByRole('button', {name: 'Повторить загрузку', exact: true}).waitFor({timeout: 30000});
    assert.equal(await p.locator('#export').isDisabled(), true);
    assert.equal(await p.locator('#scene canvas').count(), 0);
    await p.unroute(pattern);
    await p.getByRole('button', {name: 'Повторить загрузку', exact: true}).click();
    await p.waitForSelector('body[data-ready="true"]', {timeout: 30000});
    assert.equal(await p.locator('#scene canvas').count(), 1);
    assert.equal(await p.locator('#export').isEnabled(), true);
    await c.close();
  });
  await check('no WebGL shows an actionable error with export disabled', async () => {
    const c = await browser.newContext();
    await c.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (String(type).includes('webgl')) return null;
        return original.call(this, type, ...args);
      };
    });
    const p = await c.newPage();
    await p.goto(url);
    await p.getByText('3D-сцена недоступна', {exact: true}).waitFor();
    assert.equal(await p.locator('#export').isDisabled(), true);
    assert.equal(await p.getByRole('button', {name: 'Повторить загрузку', exact: true}).isVisible(), true);
    await c.close();
  });
  await writeFile(path.join(output, 'result.json'), JSON.stringify({passed, screenshots: output}, null, 2) + '\n');
  console.log(`${passed.length} browser scenarios passed. Artifacts: ${output}`);
} finally {
  await browser.close();
}
