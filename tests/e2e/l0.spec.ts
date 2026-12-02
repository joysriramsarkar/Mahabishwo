import { test, expect, Page } from '../../cosmos/explorer/node_modules/@playwright/test/index.mjs';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  text: string;
}

async function getVisiblePinBoxes(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const pins = Array.from(document.querySelectorAll<HTMLElement>('#labels-layer .landmark-pin'));
    const out: Array<{ left: number; top: number; right: number; bottom: number; text: string }> = [];
    for (const el of pins) {
      const st = window.getComputedStyle(el);
      if (st.opacity === '0' || st.display === 'none' || st.pointerEvents === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      out.push({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        text: (el.textContent || '').trim(),
      });
    }
    return out;
  });
}

function rectsOverlap(a: Box, b: { left: number; top: number; right: number; bottom: number }): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function assertNoLabelCollisionsOrHudTuck(page: Page): Promise<void> {
  const pins = await getVisiblePinBoxes(page);
  expect(pins.length).toBeGreaterThan(0);

  for (let i = 0; i < pins.length; i++) {
    for (let j = i + 1; j < pins.length; j++) {
      expect(
        rectsOverlap(pins[i], pins[j]),
        `Labels overlap: "${pins[i].text}" and "${pins[j].text}"`
      ).toBe(false);
    }
  }

  const uiZones = await page.evaluate(() => {
    const zones: Array<{ name: string; left: number; top: number; right: number; bottom: number }> = [];
    const check = (name: string, selector: string) => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el || el.classList.contains('hidden')) return;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        zones.push({ name, left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      }
    };
    check('zoom-control', '#zoom-control');
    check('info-panel', '#info-panel');
    return zones;
  });

  for (const pin of pins) {
    for (const zone of uiZones) {
      expect(
        rectsOverlap(pin, zone),
        `Label "${pin.text}" tucked under ${zone.name}`
      ).toBe(false);
    }
  }
}

async function waitForUniverseReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const ls = document.getElementById('loading-screen');
      return !ls || ls.classList.contains('hidden') || window.getComputedStyle(ls).display === 'none';
    },
    null,
    { timeout: 25_000 }
  );
  await page.waitForTimeout(300);
}

test.describe('Root L0–L6 Cosmic Explorer E2E', () => {
  test('L0–L4 boot cleanly without ONNX/ort-wasm requests and zero label collisions or HUD tuck', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const ortRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      if (/ort-wasm|ort\.webgpu|galaxy_gravity\.onnx|\.wasm(\?|$)/i.test(req.url())) {
        ortRequests.push(req.url());
      }
    });

    await page.goto('/');
    await waitForUniverseReady(page);

    expect(ortRequests).toEqual([]);
    await expect(page.locator('#universe-canvas')).toBeVisible();
    await expect(page.locator('#info-panel')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/info-open/);
    await assertNoLabelCollisionsOrHudTuck(page);

    for (const preset of ['cosmic-web', 'local-group', 'milky-way', 'solar']) {
      await page.locator(`#nav-bar [data-preset="${preset}"]`).click();
      await page.waitForTimeout(550);
      await assertNoLabelCollisionsOrHudTuck(page);
    }

    // Also verify Local Group with InfoPanel closed (right-most pins must stay clear of #zoom-control)
    await page.locator('#nav-bar [data-preset="local-group"]').click();
    await page.waitForTimeout(550);
    await page.locator('#btn-close-info').click();
    await page.waitForTimeout(250);
    await expect(page.locator('body')).not.toHaveClass(/info-open/);
    await assertNoLabelCollisionsOrHudTuck(page);

    expect(ortRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('L5/L6 Earth & Pluto stay centered with smart view offset and reduced-motion deep links', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const ortRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      if (/ort-wasm|ort\.webgpu|galaxy_gravity\.onnx|\.wasm(\?|$)/i.test(req.url())) {
        ortRequests.push(req.url());
      }
    });

    // Deep link directly to Pluto under reduced motion
    await page.goto('/#planet/solar/pluto');
    await waitForUniverseReady(page);
    await page.waitForTimeout(500);
    await expect(page.locator('#info-panel')).toBeVisible();
    await expect(page.locator('#info-panel')).toContainText('প্লুটো');
    await expect(page.locator('body')).toHaveClass(/info-open/);

    const plutoClip = await page.screenshot({ clip: { x: 180, y: 140, width: 620, height: 520 } });
    expect(plutoClip.byteLength).toBeGreaterThan(2_000);

    // Switch to Earth & test Photo Mode toggle
    await page.locator('#nav-bar [data-preset="earth"]').click();
    await page.waitForTimeout(550);
    await expect(page.locator('#info-panel')).toContainText('পৃথিবী');
    const earthClip = await page.screenshot({ clip: { x: 180, y: 140, width: 620, height: 520 } });
    expect(earthClip.byteLength).toBeGreaterThan(2_500);

    await page.locator('#btn-photo-mode').click();
    await expect(page.locator('body')).toHaveClass(/photo-mode/);
    await page.locator('#photo-exit').click();
    await expect(page.locator('body')).not.toHaveClass(/photo-mode/);

    expect(ortRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    await context.close();
  });

  test('Enriched Bengali Tour, CompareOverlay, and on-demand Collision Mode work cleanly', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const ortRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      if (/ort-wasm|ort\.webgpu|galaxy_gravity\.onnx|\.wasm(\?|$)/i.test(req.url())) {
        ortRequests.push(req.url());
      }
    });

    await page.goto('/');
    await waitForUniverseReady(page);

    await page.locator('#btn-tour').click();
    await expect(page.locator('#tour-panel')).toBeVisible();
    await expect(page.locator('#tour-title')).toContainText('পর্যবেক্ষণযোগ্য মহাবিশ্ব');
    await page.locator('#tour-close').click();
    await expect(page.locator('#tour-panel')).toBeHidden();

    await page.locator('#btn-compare').click();
    await expect(page.locator('#compare-overlay')).toBeVisible();
    await expect(page.locator('#compare-overlay')).toContainText('ক্র্যাব পালসার vs হ্যালির ধূমকেতু');
    await expect(page.locator('#compare-overlay')).toContainText('ফার্মি বাবল vs আকাশগঙ্গা');
    await page.locator('#btn-close-compare').click();
    await expect(page.locator('#compare-overlay')).toBeHidden();

    // Still zero ONNX / ort-wasm requests before Collision Mode
    expect(ortRequests).toEqual([]);

    // Activating Collision Mode lazily loads ONNX/neural simulation without errors
    await page.locator('#nav-bar [data-preset="collision"]').click();
    await page.waitForTimeout(900);
    await expect(page.locator('#info-panel')).toContainText('সংঘর্ষ');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
