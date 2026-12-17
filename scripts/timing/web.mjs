/**
 * Playwright helper for Expo web cold start / first render, tab list render,
 * and optional user-flow screenshots.
 *
 * Usage:
 *   node scripts/timing/web.mjs --url http://127.0.0.1:8081 --out /tmp/web.json
 *   node scripts/timing/web.mjs --url http://127.0.0.1:8081 --screenshots /opt/cursor/artifacts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

async function loadPlaywright() {
  const specifier = 'playwright';
  try {
    return await import(specifier);
  } catch {
    try {
      return require(specifier);
    } catch {
      throw new Error(
        'Playwright is not installed. Run: npm install --no-save playwright && npx playwright install chromium',
      );
    }
  }
}

async function launchBrowser(playwright) {
  const chromePath = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';
  try {
    return await playwright.chromium.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
  } catch {
    return playwright.chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
  }
}

async function waitForHome(page, timeoutMs) {
  const started = Date.now();
  await page.goto(arg('--url', 'http://127.0.0.1:8081'), {
    waitUntil: 'domcontentloaded',
    timeout: timeoutMs,
  });
  const home = page.getByTestId('screen-home');
  await home.waitFor({ state: 'visible', timeout: timeoutMs });
  const firstMeaningfulPaintMs = Date.now() - started;
  const paint = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint');
    const fcp = paints.find((entry) => entry.name === 'first-contentful-paint');
    return {
      domContentLoadedMs: nav ? nav.domContentLoadedEventEnd : null,
      loadEventMs: nav ? nav.loadEventEnd : null,
      firstContentfulPaintMs: fcp ? fcp.startTime : null,
    };
  });
  return { firstMeaningfulPaintMs, ...paint };
}

async function clickTab(page, testId) {
  await page.getByTestId(testId).click();
}

async function measureListRender(page) {
  const start = Date.now();
  await clickTab(page, 'tab-recipes');
  await page.getByTestId('screen-recipes').waitFor({ state: 'visible', timeout: 30000 });
  const emptyOrList = page.locator(
    '[data-testid="recipes-empty"], [data-testid="recipes-list"], [data-testid="recipes-no-results"]',
  );
  await emptyOrList.first().waitFor({ state: 'visible', timeout: 30000 });
  return Date.now() - start;
}

async function screenshot(page, dir, name) {
  if (!dir) return null;
  mkdirSync(dir, { recursive: true });
  const path = join(dir, name);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function driveAndCapture(page, dir) {
  const shots = {};
  shots.home = await screenshot(page, dir, 'whisk-web-home.png');

  await clickTab(page, 'tab-plan');
  await page.getByTestId('screen-plan').waitFor({ state: 'visible', timeout: 30000 });
  shots.plan = await screenshot(page, dir, 'whisk-web-plan.png');

  await clickTab(page, 'tab-shop');
  await page.getByTestId('screen-shop').waitFor({ state: 'visible', timeout: 30000 });
  shots.shop = await screenshot(page, dir, 'whisk-web-shop.png');

  await clickTab(page, 'tab-recipes');
  await page.getByTestId('screen-recipes').waitFor({ state: 'visible', timeout: 30000 });
  shots.recipes = await screenshot(page, dir, 'whisk-web-recipes.png');

  await clickTab(page, 'tab-add');
  await page.getByTestId('screen-add').waitFor({ state: 'visible', timeout: 30000 });
  shots.add = await screenshot(page, dir, 'whisk-web-add.png');

  const importShots = {};
  try {
    await page.goto(new URL('/import/url', arg('--url', 'http://127.0.0.1:8081')).toString(), {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.getByTestId('screen-import-url').waitFor({ state: 'visible', timeout: 15000 });
    importShots.url = await screenshot(page, dir, 'whisk-web-import-url.png');
  } catch (error) {
    importShots.urlError = error instanceof Error ? error.message : String(error);
  }

  try {
    await page.goto(new URL('/import/share', arg('--url', 'http://127.0.0.1:8081')).toString(), {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.getByTestId('screen-import-share').waitFor({ state: 'visible', timeout: 15000 });
    importShots.share = await screenshot(page, dir, 'whisk-web-import-share.png');
  } catch (error) {
    importShots.shareError = error instanceof Error ? error.message : String(error);
  }

  try {
    await page.goto(new URL('/import/manual', arg('--url', 'http://127.0.0.1:8081')).toString(), {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.getByTestId('screen-import-manual').waitFor({ state: 'visible', timeout: 15000 });
    importShots.manual = await screenshot(page, dir, 'whisk-web-import-manual.png');
  } catch (error) {
    importShots.manualError = error instanceof Error ? error.message : String(error);
  }

  return { shots, importShots };
}

async function main() {
  const url = arg('--url', 'http://127.0.0.1:8081');
  const out = arg('--out', '');
  const screenshotsDir = arg('--screenshots', '');
  const timeoutMs = Number(arg('--timeout', '120000'));

  const playwright = await loadPlaywright();
  const browser = await launchBrowser(playwright);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  // Expo's HTML handler for `/` omits COOP/COEP, so SharedArrayBuffer stays undefined.
  // Metro assets already get isolation headers from metro.config.js; the document needs them too.
  await context.route('**/*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: {
        ...response.headers(),
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-embedder-policy': 'credentialless',
      },
    });
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (error) => consoleErrors.push(String(error)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    const cold = await waitForHome(page, timeoutMs);
    const listRenderMs = await measureListRender(page);
    let capture = null;
    if (screenshotsDir) {
      await clickTab(page, 'tab-home');
      await page.getByTestId('screen-home').waitFor({ state: 'visible', timeout: 30000 });
      capture = await driveAndCapture(page, screenshotsDir);
    }
    const result = {
      url,
      viewport: { width: 390, height: 844 },
      coldStart: cold,
      listRenderMs,
      consoleErrors,
      screenshots: capture,
      iosVerified: false,
      note: 'Linux Expo web + Playwright. iOS simulator/device not available.',
    };
    if (out) {
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
    }
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } finally {
    await browser.close();
  }
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
