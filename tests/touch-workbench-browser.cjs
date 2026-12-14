'use strict';
// Chromium emulation with a synthetic level-up, real touch taps and live frames.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  try {
    const viewport = { width: 740, height: 360 };
    const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
    page.setDefaultTimeout(6000);
    await page.goto(process.env.GAME_URL || pathToFileURL(path.resolve('index.html')).href);
    await page.waitForFunction(() => typeof reset === 'function');
    await page.evaluate(() => reset());
    await page.waitForSelector('#touch-move');
    await page.setViewportSize({ width: 360, height: 740 });
    await page.waitForSelector('#landscape-hint');
    assert.equal(await page.evaluate(() => state), 'paused');
    await page.setViewportSize(viewport);
    await page.waitForSelector('#landscape-hint', { state: 'hidden' });
    await page.tap('#start');
    await page.waitForSelector('#touch-aim');
    await page.evaluate(() => upgrade());
    const cards = page.locator('#module-options button');
    const detail = page.locator('#module-detail');
    for (const i of [1, 2, 0]) {
      await detail.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await cards.nth(i).tap();
      assert.equal(await cards.nth(i).getAttribute('aria-pressed'), 'true');
      assert.equal(await detail.evaluate(el => el.scrollTop), 0);
      const box = await page.locator('#confirm-upgrade').boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= viewport.height);
    }
    await page.tap('#confirm-upgrade');
    await page.waitForSelector('#touch-move');
    assert.equal(await page.evaluate(() => state), 'playing');
    console.log('Rotation, resume and module selection passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
