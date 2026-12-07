/**
 * EasyCafe live visual QA — boots both viewports, walks every surface,
 * records console errors, failed requests and horizontal overflow.
 *
 *   node scripts/visual-qa.mjs round1
 */
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const round = process.argv[2] ?? 'round1';
const outDir = path.join('.artifacts', 'qa', round);
const BASE = process.env.QA_BASE ?? 'http://localhost:5173';
const CAFE = 'bean-theory';
const TABLE = 'bt-t01-2f7a9c';

const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 1024, height: 768 };
const MOBILE = { width: 390, height: 844 };

const problems = [];

async function audit(page, name) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
    overflowing: [...document.querySelectorAll('*')]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.right > window.innerWidth + 1.5;
      })
      .slice(0, 6)
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        cls: (element.className || '').toString().slice(0, 80),
        right: Math.round(element.getBoundingClientRect().right),
      })),
  }));

  if (metrics.scrollWidth > metrics.clientWidth + 1) {
    problems.push({
      view: name,
      kind: 'horizontal-overflow',
      detail: `${metrics.scrollWidth}px content in ${metrics.clientWidth}px viewport`,
      nodes: metrics.overflowing,
    });
  }

  const broken = await page.evaluate(() =>
    [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.src)
      .slice(0, 4),
  );
  if (broken.length) problems.push({ view: name, kind: 'broken-image', detail: broken.join(', ') });

  return metrics;
}

async function shoot(page, name) {
  await page.waitForTimeout(420);
  await audit(page, name);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true });
}

async function run() {
  await fs.mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: DESKTOP, deviceScaleFactor: 1 });
  const page = await context.newPage();

  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 300));
  });
  page.on('requestfailed', (request) => {
    const url = request.url();
    const reason = request.failure()?.errorText ?? '';
    if (url.includes('fonts.g')) return;
    if (reason.includes('ERR_ABORTED')) return; // SSE torn down on navigation
    failedRequests.push(`${request.method()} ${url} — ${reason}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().includes('fonts.g')) {
      failedRequests.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    }
  });

  // ---- Merchant desktop ----
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await shoot(page, 'desktop-login');

  await page.fill('#email', 'owner@easycafe.in');
  await page.fill('#password', 'EasyCafe@123');
  await page.click('button[type=submit]');
  await page.waitForURL('**/overview');
  await page.waitForTimeout(1200);
  await shoot(page, 'desktop-overview');

  for (const [route, name] of [
    ['/orders', 'desktop-kds'],
    ['/pos', 'desktop-pos'],
    ['/menu', 'desktop-menu'],
    ['/inventory', 'desktop-inventory'],
    ['/tables', 'desktop-tables'],
    ['/customers', 'desktop-customers'],
    ['/settings', 'desktop-settings'],
  ]) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);
    await shoot(page, name);
  }

  // KOT preview
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const printButton = page.locator('button[aria-label^="Print KOT"]').first();
  if (await printButton.count()) {
    await printButton.click();
    await shoot(page, 'desktop-kot-preview');
    await page.keyboard.press('Escape');
  }

  // POS modifier drawer
  await page.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const firstDish = page.locator('button:has-text("Iced Spanish Latte")').first();
  if (await firstDish.count()) {
    await firstDish.click();
    await shoot(page, 'desktop-pos-modifiers');
    await page.keyboard.press('Escape');
  }

  // Command palette
  await page.keyboard.press('Meta+k');
  await shoot(page, 'desktop-command-palette');
  await page.keyboard.press('Escape');

  // ---- Tablet POS ----
  const tablet = await browser.newContext({ viewport: TABLET });
  const tabletPage = await tablet.newPage();
  await tabletPage.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await tabletPage.fill('#email', 'manager@easycafe.in');
  await tabletPage.fill('#password', 'EasyCafe@123');
  await tabletPage.click('button[type=submit]');
  await tabletPage.waitForURL('**/overview');
  tabletPage.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`[tablet] ${message.text().slice(0, 200)}`);
  });
  for (const [route, name] of [
    ['/pos', 'tablet-pos'],
    ['/orders', 'tablet-kds'],
    ['/overview', 'tablet-overview'],
  ]) {
    await tabletPage.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' });
    await tabletPage.waitForTimeout(700);
    await shoot(tabletPage, name);
  }

  // ---- Customer QR mobile ----
  const mobile = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const mobilePage = await mobile.newPage();
  mobilePage.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(`[mobile] ${message.text().slice(0, 200)}`);
  });

  await mobilePage.goto(`${BASE}/t/${CAFE}/${TABLE}`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(800);
  await shoot(mobilePage, 'mobile-menu');

  await mobilePage.locator('button:has-text("Iced Spanish Latte")').first().click();
  await shoot(mobilePage, 'mobile-item-sheet');
  const addButton = mobilePage.locator('button:has-text("Add ·")').first();
  if (await addButton.count()) await addButton.click();
  await mobilePage.waitForTimeout(300);
  await shoot(mobilePage, 'mobile-cart-bar');
  await mobilePage.locator('button:has-text("View cart")').first().click();
  await shoot(mobilePage, 'mobile-cart-sheet');

  // Real end-to-end order from the QR app
  await mobilePage.fill('input[placeholder="For the bill"]', 'QA Guest');
  await mobilePage.fill('input[placeholder="10-digit mobile"]', '9876501234');
  await mobilePage.locator('button:has-text("Send order to the kitchen")').click();
  await mobilePage.waitForURL('**/order/**', { timeout: 15000 });
  await mobilePage.waitForTimeout(1200);
  await shoot(mobilePage, 'mobile-order-tracker');

  const orderId = mobilePage.url().split('/order/')[1];
  const orderCode = await mobilePage.evaluate(() => document.querySelector('header .num')?.textContent?.trim() ?? '');

  // Kitchen must see it live, then advance it
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const code = orderCode;
  const newest = page.locator('article').filter({ hasText: orderCode }).first();
  if (await newest.count()) {
    await newest.locator('button:has-text("Accept ticket")').click();
    await page.waitForTimeout(700);
    await newest.locator('button:has-text("Start cooking")').click();
    await page.waitForTimeout(700);
    await newest.locator('button:has-text("Mark ready")').click();
    await page.waitForTimeout(900);
    await shoot(page, 'desktop-kds-advanced');
  }

  await mobilePage.reload({ waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(1000);
  await shoot(mobilePage, 'mobile-tracker-ready');

  // Narrow-phone floor
  await mobilePage.setViewportSize({ width: 375, height: 812 });
  await mobilePage.goto(`${BASE}/t/${CAFE}/${TABLE}`, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(700);
  await shoot(mobilePage, 'mobile-375-menu');
  await mobilePage.setViewportSize({ width: 390, height: 844 });

  // Print layout check at 80mm
  await page.setViewportSize({ width: 420, height: 800 });
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const billButton = page.locator('button[aria-label^="Print KOT"]').first();
  if (await billButton.count()) {
    await billButton.click();
    await page.emulateMedia({ media: 'print' });
    await shoot(page, 'print-kot-80mm');
    await page.emulateMedia({ media: 'screen' });
  }

  // Print geometry: only the receipt should remain and it must measure 80mm.
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => {
    const receipt = document.querySelector('.receipt');
    if (!receipt) return null;
    const rect = receipt.getBoundingClientRect();
    return {
      widthMm: Math.round((rect.width / 96) * 25.4 * 10) / 10,
      chromeHidden: document.querySelector('.no-print')
        ? getComputedStyle(document.querySelector('.no-print')).display === 'none'
        : null,
    };
  });
  await page.emulateMedia({ media: 'screen' });

  await browser.close();

  const report = { round, orderId, code, print, consoleErrors, failedRequests, problems };
  await fs.writeFile(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
