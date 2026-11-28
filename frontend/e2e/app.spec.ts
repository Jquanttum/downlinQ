// Browser-level checks (spec items 33-38). Run with: npx playwright install chromium && npm run e2e
import { test, expect } from '@playwright/test';
const MOZ = 'moz-extension://id/enhanced-reader.html?openApp&pdf=' + encodeURIComponent('https://example.org/paper.pdf');

test('page never scrolls sideways (desktop and phone)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox').fill(MOZ); await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.getByText('https://example.org/paper.pdf').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
test('manifest is linked and the service worker takes control; shell loads offline', async ({ page, context }) => {
  await page.goto('/');
  expect(await page.locator('link[rel=manifest]').getAttribute('href')).toBe('/manifest.webmanifest');
  await page.evaluate(() => navigator.serviceWorker.ready); await page.reload();
  await context.setOffline(true); await page.reload();
  await expect(page.getByText('Complex links. Simple downloads.')).toBeVisible();
  await page.getByRole('textbox').fill(MOZ); await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.getByText('Extracted (not verified)')).toBeVisible();
});
test('phone: bottom tab bar is fixed to the bottom', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto('/');
  const box = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  const vh = page.viewportSize()!.height;
  expect(Math.abs(box!.y + box!.height - vh)).toBeLessThan(2);
});
