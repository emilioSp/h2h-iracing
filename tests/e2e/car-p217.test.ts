// Verifies the car overlay renders live values from a P217 dump without an ABS setting.
import { expect, test } from '@playwright/test';

test('given the P217 has no ABS setting when telemetry arrives then the overlay shows N/A alongside the available settings', async ({
  page,
}) => {
  await page.goto('http://127.0.0.1:4175/car');

  await expect(page.getByText('N/A', { exact: true })).toBeVisible();
  await expect(page.getByText('3', { exact: true })).toBeVisible();
  await expect(page.getByText('56.0%', { exact: true })).toBeVisible();
  await expect(page.getByText('OFF', { exact: true })).toBeVisible();
});
