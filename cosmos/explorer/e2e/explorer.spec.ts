import { test, expect } from '@playwright/test';
import { tableFromArrays, tableToIPC } from 'apache-arrow';

test('loads with extragalactic badge and 9-mode nav', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toContainText('আকাশগঙ্গা: বাদ');
  await expect(page.getByRole('region', { name: 'মহাজাগতিক দৃশ্য' })).toBeVisible();
  await expect(page.getByRole('button', { name: '৯ · Model Lab' })).toBeVisible();
});

test('keyboard 1-9 switches view modes', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '৮ · Statistics Inspector' })).toBeVisible();
  await page.keyboard.press('8');
  await expect(page.getByText('Statistics & Physics Inspector')).toBeVisible();
  await page.keyboard.press('9');
  await expect(page.getByText('Model Lab & Ensemble Compare')).toBeVisible();
  await page.keyboard.press('3');
  await expect(page.getByText(/BAO রিং/)).toBeVisible();
});

test('dual-scope switch shows Local scope with embedded L0 handoff', async ({ page }) => {
  await page.route('http://localhost:3000/**', (route) => route.fulfill({
    status: 200, contentType: 'text/html', body: '<title>L0 test</title><p>Solar System test harness</p>',
  }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Local', exact: true }).click();
  await expect(page.getByText('Local Universe Scope')).toBeVisible();
  await expect(page.getByText(/L0 সৌরজগৎ মডিউল/)).toBeVisible();
  await page.getByRole('button', { name: 'L0 এখানেই খুলুন' }).click();
  await expect(page.frameLocator('iframe[title="COSMOS L0 Solar System"]').locator('body')).toContainText('Solar System test harness');
  await page.getByRole('button', { name: 'Extragalactic' }).click();
  await expect(page.getByRole('banner')).toContainText('আকাশগঙ্গা: বাদ');
});

test('frame toggle and caveat counter are visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Comoving-now/ }).click();
  await expect(page.getByText(/caveats/)).toBeVisible();
});

test('comoving view shows unphysical-viewpoint banner', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '৫ · Comoving Volume' })).toBeVisible();
  await page.keyboard.press('5');
  await expect(page.getByRole('alert')).toContainText('অভৌত দৃষ্টিকোণ');
});

test('all desktop modes run without uncaught browser errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('button', { name: '১ · Cosmic Web / Light-cone 3D' })).toBeVisible();
  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(120);
  }
  expect(errors).toEqual([]);
});

test('Model Lab loads a real Arrow IPC tile and labels it SIM', async ({ page }) => {
  const fixture = tableFromArrays({
    id: new Uint32Array([1, 2, 3]),
    ra: new Float32Array([10, 20, 30]),
    dec: new Float32Array([-5, 0, 5]),
    z_cos: new Float32Array([0.01, 0.02, 0.03]),
    chi: new Float32Array([4.3, 8.6, 12.9]),
    log_mstar: new Float32Array([9, 10, 11]),
    evidence: ['SIM', 'SIM', 'SIM'],
  });
  await page.route('**/v1/lightcone/tiles/2/7', (route) => route.fulfill({
    status: 200,
    contentType: 'application/vnd.apache.arrow.stream',
    body: Buffer.from(tableToIPC(fixture, 'stream')),
    headers: { 'X-Evidence': 'SIM' },
  }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: '৯ · Model Lab' })).toBeVisible();
  await page.keyboard.press('9');
  await page.getByRole('button', { name: 'Arrow tile লোড' }).click();
  await expect(page.getByText('লোডকৃত SIM বস্তু: 3')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByText('SIM · সিমুলেটেড').first()).toBeVisible();
});

test('survey filters and Sky Atlas footprints render cleanly in static fallback', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('স্ট্যাটিক স্ন্যাপশট').first()).toBeVisible();
  await page.getByRole('group', { name: 'জরিপ ফিল্টার' }).getByRole('button', { name: /SDSS DR17/ }).click();
  await expect(page.getByText(/জরিপ: SDSS DR17/)).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.getByRole('button', { name: 'জরিপ ফুটেজ (SDSS/DESI/2MRS)' })).toBeVisible();
  await page.getByRole('button', { name: 'জরিপ ফুটেজ (SDSS/DESI/2MRS)' }).click();
  await expect(page.getByText(/SDSS DR17 \(14,555 deg²\)/)).toBeVisible();
});

test('live FastAPI /v1/objects + /v1/surveys/footprints hydrate OBS status honestly', async ({ page }) => {
  await page.route('**/v1/objects', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      count: 1,
      storage_mode: 'static-snapshot',
      survey_counts: { 'SDSS DR17': 1 },
      objects: [{
        id: 'sdss-3c273',
        name: '3C 273 (First Identified Quasar)',
        type: 'galaxy',
        evidence: 'OBS',
        confidence: 'A',
        boundary_kind: 'physical',
        ra_deg: 187.278,
        dec_deg: 2.052,
        distance_mpc: 684.5,
        distance_sigma_mpc: null,
        redshift: 0.1583,
        redshift_sigma: null,
        survey: 'SDSS DR17',
        release: 'SDSS DR17',
        source: 'Schmidt 1963; SDSS DR17',
        summary: 'First identified optical quasar.',
        radius_mpc: null,
      }],
    }),
  }));
  await page.route('**/v1/surveys/footprints', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      evidence: 'OBS',
      storage_mode: 'static-snapshot',
      footprints: [{
        id: 'sdss-dr17',
        label: 'SDSS DR17',
        release: 'DR17 (2021)',
        coverage: 'region',
        area_deg2: 14555,
        total_objects: 1200000000,
        color: '#38BDF8',
        evidence: 'OBS',
        citation: "Abdurro'uf et al. 2022",
        url: 'https://www.sdss4.org/dr17/',
        regions: [{ name: 'North Galactic Cap (Main)', ra_min: 110, ra_max: 260, dec_min: -5, dec_max: 68 }],
        notes: 'SDSS DR17 footprint',
      }],
      counts: { 'SDSS DR17': 1 },
    }),
  }));

  await page.goto('/');
  await expect(page.getByText('লাইভ API')).toBeVisible();
  await expect(page.getByText('3C 273 (First Identified Quasar)')).toBeVisible();
});
