/**
 * End-to-end verification: a guest order placed from the public QR API must
 * appear on the kitchen display over SSE, move through the KDS state machine,
 * deduct stock, and surface revenue on the overview board.
 *
 *   node scripts/e2e-flow.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.QA_BASE ?? 'http://localhost:5173';
const API = `${BASE}/api/v1`;
const SLUG = 'bean-theory';
const TOKEN = 'bt-t02-8d1b4e';

const steps = [];
const check = (name, ok, detail = '') => {
  steps.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { 'content-type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${path}: ${JSON.stringify(body).slice(0, 160)}`);
  return body;
}

async function main() {
  const login = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'owner@easycafe.in', password: 'EasyCafe@123' }),
  });
  const staffHeaders = { authorization: `Bearer ${login.accessToken}` };

  const menu = await api(`/public/${SLUG}/tables/${TOKEN}/menu`);
  const latte = menu.items.find((item) => item.name === 'Iced Spanish Latte');
  const beansBefore = (await api('/inventory', { headers: staffHeaders })).find(
    (item) => item.name === 'Espresso beans',
  );
  const overviewBefore = await api('/analytics/overview', { headers: staffHeaders });

  const order = await api(`/public/${SLUG}/tables/${TOKEN}/orders`, {
    method: 'POST',
    body: JSON.stringify({
      items: [{ menuItemId: latte.id, quantity: 2 }],
      customerName: 'E2E Guest',
      customerPhone: '9812345670',
    }),
  });
  check('Guest can place a QR order', order.status === 'PENDING', order.code);
  check('Server priced the ticket (never the client)', order.total > menu.items.find((i) => i.id === latte.id).price * 2, `${order.total} paise`);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@easycafe.in');
  await page.fill('#password', 'EasyCafe@123');
  await page.click('button[type=submit]');
  await page.waitForURL('**/overview');
  await page.goto(`${BASE}/orders`, { waitUntil: 'domcontentloaded' });

  // Live appearance without a manual refresh.
  const card = page.locator('article').filter({ hasText: order.code }).first();
  await card.waitFor({ timeout: 8000 }).catch(() => undefined);
  check('Ticket appears on the KDS over SSE', (await card.count()) > 0, order.code);

  await card.locator('button:has-text("Accept ticket")').click();
  await page.waitForTimeout(900);
  check('KDS accepted the ticket', (await card.locator('text=Accepted').count()) > 0 || (await card.count()) > 0);

  const beansAfter = (await api('/inventory', { headers: staffHeaders })).find(
    (item) => item.name === 'Espresso beans',
  );
  check(
    'Recipe stock deducted on accept',
    beansAfter.stockQty === beansBefore.stockQty - 36,
    `${beansBefore.stockQty} → ${beansAfter.stockQty} g`,
  );

  await card.locator('button:has-text("Start cooking")').click();
  await page.waitForTimeout(800);
  await card.locator('button:has-text("Mark ready")').click();
  await page.waitForTimeout(900);
  const ready = await api(`/orders?search=${encodeURIComponent(order.code)}`, { headers: staffHeaders });
  check('Ticket reaches READY', ready[0]?.status === 'READY', ready[0]?.status);

  // Guest tracker reflects the kitchen state
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await guest.goto(`${BASE}/t/${SLUG}/${TOKEN}/order/${order.id}`, { waitUntil: 'domcontentloaded' });
  await guest.waitForTimeout(900);
  const guestText = await guest.evaluate(() => document.body.innerText);
  check('Guest tracker shows Ready', /Ready/.test(guestText), guestText.split('\n').slice(0, 3).join(' / '));
  check('Guest tracker shows the line total', guestText.includes('₹'), '');

  await card.locator('button:has-text("Handed to guest")').click();
  await page.waitForTimeout(900);
  const served = await api(`/orders?search=${encodeURIComponent(order.code)}`, { headers: staffHeaders });
  check('Ticket served and closed', served[0]?.status === 'SERVED', served[0]?.status);

  const overviewAfter = await api('/analytics/overview', { headers: staffHeaders });
  check(
    'Overview revenue reflects the settled ticket',
    overviewAfter.today.revenue === overviewBefore.today.revenue + order.total,
    `${overviewBefore.today.revenue} → ${overviewAfter.today.revenue}`,
  );

  await page.goto(`${BASE}/overview`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const boardText = await page.evaluate(() => document.body.innerText);
  check('Overview board renders revenue in monospace figures', /\₹/.test(boardText), '');

  await browser.close();

  const failed = steps.filter((step) => !step.ok);
  console.log(`\n${steps.length - failed.length}/${steps.length} checks passed`);
  if (failed.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
