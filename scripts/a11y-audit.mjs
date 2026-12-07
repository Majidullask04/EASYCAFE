/**
 * Accessibility + keyboard audit for every console surface.
 * Checks accessible names, labels, focus rings and reduced-motion behaviour.
 *
 *   node scripts/a11y-audit.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.QA_BASE ?? 'http://localhost:5173';

const collect = () => {
  const visible = (element) => {
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };

  const nameOf = (element) =>
    (element.getAttribute('aria-label') ||
      element.getAttribute('title') ||
      element.textContent ||
      element.getAttribute('alt') ||
      '').trim();

  return {
    unnamedButtons: [...document.querySelectorAll('button, [role=switch], a[href]')]
      .filter((element) => visible(element) && !nameOf(element))
      .map((element) => element.outerHTML.slice(0, 110))
      .slice(0, 8),
    unlabelledInputs: [...document.querySelectorAll('input, select, textarea')]
      .filter((element) => {
        if (!visible(element)) return false;
        if (element.getAttribute('aria-label')) return false;
        if (element.id && document.querySelector(`label[for="${element.id}"]`)) return false;
        return !element.closest('label');
      })
      .map((element) => element.outerHTML.slice(0, 110))
      .slice(0, 8),
    imagesWithoutAlt: [...document.images].filter((image) => visible(image) && !image.alt).length,
    transitioned: [...document.querySelectorAll('*')]
      .filter((element) => {
        if (!visible(element)) return false;
        const duration = getComputedStyle(element).transitionDuration;
        return duration && duration !== '0s' && Number.parseFloat(duration) > 0.05;
      })
      .length,
  };
};

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', 'owner@easycafe.in');
  await page.fill('#password', 'EasyCafe@123');
  await page.click('button[type=submit]');
  await page.waitForURL('**/overview');
  await page.waitForTimeout(500);

  const report = {};
  for (const route of ['overview', 'orders', 'pos', 'menu', 'inventory', 'tables', 'customers', 'settings']) {
    await page.goto(`${BASE}/${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);
    report[route] = await page.evaluate(collect);

    // Keyboard: first Tab must land on a focusable element with a visible ring.
    await page.keyboard.press('Tab');
    report[route].focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return { focused: false };
      const style = getComputedStyle(element);
      return {
        focused: true,
        tag: element.tagName.toLowerCase(),
        outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
        hasRing: style.outlineStyle !== 'none' || style.boxShadow !== 'none',
      };
    });
  }

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
