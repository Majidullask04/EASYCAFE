/**
 * Interaction smoke: opens every drawer/dialog/tab and fails on console errors.
 *   node scripts/interaction-smoke.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.QA_BASE ?? 'http://localhost:5173';
const errors = [];
const results = [];

async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, ok: false, detail: String(error).slice(0, 200) });
    console.log(`FAIL ${name} — ${String(error).slice(0, 160)}`);
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text().slice(0, 240));
});
page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 200)}`));

await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await page.fill('#email', 'owner@easycafe.in');
await page.fill('#password', 'EasyCafe@123');
await page.click('button[type=submit]');
await page.waitForURL('**/overview');

await step('Menu: open dish editor drawer', async () => {
  await page.goto(`${BASE}/menu`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  await page.locator('button[aria-label^="Edit "]').first().click();
  await page.getByRole('heading', { name: /Edit dish/ }).waitFor({ timeout: 4000 });
  await page.keyboard.press('Escape');
});

await step('Menu: toggle 86 on a dish and restore it', async () => {
  const firstToggle = page.locator('button[role=switch]').first();
  await firstToggle.click();
  await page.waitForTimeout(1200);
  const afterFirst = await page.locator('button[role=switch]').first().getAttribute('aria-checked');
  const toast = await page.locator('text=86’d').count();
  const back = await page.locator('text=back on').count();
  if (!toast && !back) throw new Error('no confirmation toast');
  if (afterFirst === 'false') {
    await page.locator('button[role=switch]').first().click();
    await page.waitForTimeout(1200);
  }
  const restored = await page.locator('button[role=switch]').first().getAttribute('aria-checked');
  if (restored !== 'true') throw new Error('dish left unavailable');
});

await step('Inventory: restock drawer', async () => {
  await page.goto(`${BASE}/inventory`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  await page.locator('button:has-text("Restock")').first().click();
  await page.getByRole('heading', { name: 'Restock' }).waitFor({ timeout: 4000 });
  await page.keyboard.press('Escape');
});

await step('Tables: QR drawer generates a code', async () => {
  await page.goto(`${BASE}/tables`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  await page.locator('button:has-text("QR card")').first().click();
  await page.getByRole('heading', { name: /^Table T\d+$/ }).waitFor({ timeout: 4000 });
  await page.waitForTimeout(700);
  const qr = await page.locator('img[alt^="QR code"]').count();
  if (!qr) throw new Error('QR image missing');
  await page.keyboard.press('Escape');
});

await step('Customers: history drawer', async () => {
  await page.goto(`${BASE}/customers`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  await page.locator('tbody tr').first().click();
  await page.waitForTimeout(900);
  const drawers = await page.locator('div[role=dialog]').count();
  if (!drawers) throw new Error('drawer did not open');
  await page.keyboard.press('Escape');
});

await step('Settings: every tab renders', async () => {
  await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  for (const tab of ['Tax & billing', 'Staff & roles', 'Payments', 'KOT & audio']) {
    await page.locator(`button[role=tab]:has-text("${tab}")`).click();
    await page.waitForTimeout(400);
  }
});

await step('POS: add dish, open cart totals, clear', async () => {
  await page.goto(`${BASE}/pos`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  await page.locator('button:has-text("Kyoto Cold Brew")').first().click();
  await page.waitForTimeout(400);
  const total = await page.locator('text=Total').count();
  if (!total) throw new Error('totals missing');
  await page.locator('button[aria-label^="Remove Kyoto"]').first().click();
});

await step('Command palette navigates', async () => {
  await page.keyboard.press('Meta+k');
  await page.waitForTimeout(300);
  await page.locator('button:has-text("Inventory")').first().click();
  await page.waitForURL('**/inventory', { timeout: 4000 });
});

await step('KDS: cancel confirmation dialog', async () => {
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const cancel = page.locator('button[aria-label^="Cancel EC-"]').first();
  if (await cancel.count()) {
    await cancel.click();
    await page.getByRole('heading', { name: 'Cancel this ticket?' }).waitFor({ timeout: 4000 });
    await page.locator('button:has-text("Keep ticket")').click();
  }
});

await browser.close();

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} interactions passed`);
console.log(`console errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 6).join('\n'));
if (results.some((r) => !r.ok) || errors.length) process.exit(1);
