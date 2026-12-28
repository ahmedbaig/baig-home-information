import { expect, test } from '@playwright/test';
import { WEATHER, devLogin } from './helpers';

test('standalone weather shows now, forecast and time zones', async ({ page }) => {
  await page.goto(WEATHER);
  await devLogin(page);

  await expect(page.getByRole('heading', { name: /Sky/ })).toBeVisible();
  await expect(page.getByText(/feels like/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Seven days' }).getByText(/^rain \d+%$/)).toHaveCount(7);
  await expect(page.getByRole('heading', { name: 'Time zones' })).toBeVisible();

  await page.screenshot({ path: 'docs/screenshots/weather.png' });
});

test('time zones can be added and removed', async ({ page }) => {
  await page.goto(WEATHER);
  await devLogin(page);

  await page.getByLabel('Time zone to add').selectOption('Asia/Tokyo');
  await page.getByRole('button', { name: 'Add zone' }).click();
  await expect(page.getByRole('button', { name: 'Remove Tokyo' })).toBeVisible();

  await page.getByRole('button', { name: 'Remove Tokyo' }).click();
  await expect(page.getByRole('button', { name: 'Remove Tokyo' })).toHaveCount(0);
});
