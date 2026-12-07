/**
 * Geometry + accessibility audit. No screenshots needed: this measures the DOM
 * the way a design reviewer would — overflow, tiny text, weak contrast, small
 * tap targets and clipped controls.
 *
 *   node scripts/dom-audit.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.QA_BASE ?? 'http://localhost:5173';
const CAFE = 'bean-theory';
const TABLE = 'bt-t01-2f7a9c';

const collect = () => {
  const parse = (value) => {
    const match = value.match(/rgba?\(([^)]+)\)/);
    if (!match) return null;
    const parts = match[1].split(',').map((part) => Number.parseFloat(part.trim()));
    return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
  };

  const luminance = ({ r, g, b }) => {
    const channel = (value) => {
      const s = value / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };

  const ratio = (fg, bg) => {
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const blend = (top, bottom) => {
    const a = top.a;
    return {
      r: top.r * a + bottom.r * (1 - a),
      g: top.g * a + bottom.g * (1 - a),
      b: top.b * a + bottom.b * (1 - a),
      a: 1,
    };
  };

  const effectiveBackground = (element) => {
    let node = element;
    let result = { r: 255, g: 255, b: 255, a: 1 };
    const stack = [];
    while (node && node !== document.documentElement) {
      const bg = parse(getComputedStyle(node).backgroundColor);
      if (bg && bg.a > 0.02) stack.push(bg);
      node = node.parentElement;
    }
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    if (bodyBg && bodyBg.a > 0.02) stack.push(bodyBg);
    result = stack.length ? stack[stack.length - 1] : result;
    for (let index = stack.length - 2; index >= 0; index -= 1) {
      result = blend(stack[index], result);
    }
    return result;
  };

  const visible = (element) => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };

  const describe = (element) => {
    const cls = (element.className || '').toString().split(/\s+/).slice(0, 3).join('.');
    return `${element.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`;
  };

  const problems = { overflow: [], tinyText: [], contrast: [], tapTargets: [], clipped: [] };

  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 1) {
    problems.overflow.push({
      detail: `${doc.scrollWidth} > ${doc.clientWidth}`,
      nodes: [...document.querySelectorAll('*')]
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1.5 && visible(element))
        .slice(0, 5)
        .map(describe),
    });
  }

  const textNodes = [...document.querySelectorAll('p,span,h1,h2,h3,h4,dt,dd,li,td,th,label,button,a,time')];
  for (const element of textNodes) {
    const text = element.textContent?.trim();
    if (!text || text.length < 2 || !visible(element)) continue;
    const style = getComputedStyle(element);
    const size = Number.parseFloat(style.fontSize);
    const weight = Number(style.fontWeight);
    const color = parse(style.color);
    if (!color) continue;

    if (size < 11.4 && element.children.length === 0) {
      problems.tinyText.push({ text: text.slice(0, 40), size, node: describe(element) });
    }

    const bg = effectiveBackground(element);
    const value = ratio(color.a < 1 ? blend(color, bg) : color, bg);
    const threshold = size >= 18.67 || (size >= 14 && weight >= 700) ? 3 : 4.5;
    if (value < threshold && element.children.length === 0) {
      problems.contrast.push({
        text: text.slice(0, 34),
        ratio: Math.round(value * 100) / 100,
        size,
        weight,
        node: describe(element),
        color: style.color,
      });
    }
  }

  for (const element of document.querySelectorAll('button, a, input, select, textarea, [role=switch]')) {
    if (!visible(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.height < 40 || rect.width < 40) {
      const label = (element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 30);
      if (!label) continue;
      if (element.tagName === 'A' && rect.height < 40 && rect.width > 80) {
        // inline text link, not a control
        continue;
      }
      problems.tapTargets.push({ label, w: Math.round(rect.width), h: Math.round(rect.height), node: describe(element) });
    }
  }

  for (const element of document.querySelectorAll('*')) {
    if (!visible(element)) continue;
    const style = getComputedStyle(element);
    if (!['hidden', 'clip'].includes(style.overflow) && style.overflow !== 'hidden') continue;
    if (element.children.length > 0) continue;
    if (element.scrollHeight > element.clientHeight + 3 || element.scrollWidth > element.clientWidth + 3) {
      problems.clipped.push({ text: (element.textContent || '').trim().slice(0, 30), node: describe(element) });
    }
  }

  const dedupe = (list, key) => {
    const seen = new Map();
    for (const entry of list) {
      const id = `${entry.node}-${entry[key]}`;
      if (!seen.has(id)) seen.set(id, entry);
    }
    return [...seen.values()];
  };

  return {
    overflow: problems.overflow,
    tinyText: dedupe(problems.tinyText, 'text').slice(0, 8),
    contrast: dedupe(problems.contrast, 'text').sort((a, b) => a.ratio - b.ratio).slice(0, 8),
    tapTargets: dedupe(problems.tapTargets, 'label').slice(0, 12),
    clipped: dedupe(problems.clipped, 'text').slice(0, 6),
  };
};

async function main() {
  const browser = await chromium.launch();
  const report = {};

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktop.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@easycafe.in');
  await page.fill('#password', 'EasyCafe@123');
  await page.click('button[type=submit]');
  await page.waitForURL('**/overview');
  await page.waitForTimeout(900);

  for (const route of ['overview', 'orders', 'pos', 'menu', 'inventory', 'tables', 'customers', 'settings']) {
    await page.goto(`${BASE}/${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    report[`desktop-${route}`] = await page.evaluate(collect);
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const phone = await mobile.newPage();
  await phone.goto(`${BASE}/t/${CAFE}/${TABLE}`, { waitUntil: 'domcontentloaded' });
  await phone.waitForTimeout(900);
  report['mobile-menu'] = await phone.evaluate(collect);

  await phone.locator('button:has-text("Iced Spanish Latte")').first().click();
  await phone.waitForTimeout(400);
  report['mobile-item-sheet'] = await phone.evaluate(collect);

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
