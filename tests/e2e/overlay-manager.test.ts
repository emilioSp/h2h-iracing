// Verifies the manager in Chromium with the native command boundary simulated.
import { expect, test, type Page } from '@playwright/test';

import { openManager } from '#fixtures/open-desktop-manager.ts';

const pressGlobalShortcut = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new CustomEvent('toggle-overlays')));

const holdHideCommands = async (page: Page) =>
  page.evaluate(() => {
    const internals = Reflect.get(window, '__TAURI_INTERNALS__');
    const invoke = internals.invoke;
    const hold = Promise.withResolvers<void>();
    let commands = 0;

    Reflect.set(window, 'hideCommandCount', () => commands);
    Reflect.set(window, 'releaseHideCommands', () => hold.resolve());
    internals.invoke = async (command: string, args: unknown) => {
      if (command !== 'set_overlays_hidden') return invoke(command, args);

      commands += 1;
      await hold.promise;

      return invoke(command, args);
    };
  });

test('given Car Dashboard is on and H2H is off when the manager opens then it shows the Car timing sheet', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true, h2h: false } });

  await expect(page.getByRole('img', { name: 'H2H logo' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'H2H iRacing Overlays', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Car Dashboard On', pressed: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'H2H Off', pressed: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Car Dashboard' })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Enabled' })).toBeChecked();
  const preview = page.getByRole('img', { name: 'Car Dashboard preview' });

  await expect(preview).toHaveAttribute('src', /H2H_car_telemetry_dashboard/);
  await expect(preview).toHaveJSProperty('naturalWidth', 1598);
});

test('given Car Dashboard is selected and H2H is off when H2H is selected then it shows the disabled H2H preview', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true, h2h: false } });

  await page.getByRole('button', { name: 'H2H Off' }).click();

  await expect(page.getByRole('heading', { name: 'H2H', exact: true })).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Enabled' })).not.toBeChecked();
  const preview = page.getByRole('img', { name: 'H2H preview' });

  await expect(preview).toHaveAttribute('src', /H2H_dashboard/);
  await expect(preview).toHaveJSProperty('naturalWidth', 1602);
});

test('given Car Dashboard is on and H2H is off when H2H is selected then both activation states stay unchanged', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true, h2h: false } });

  await page.getByRole('button', { name: 'H2H Off' }).click();

  await expect(
    page.getByRole('button', { name: 'Car Dashboard On', pressed: false }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'H2H Off', pressed: true })).toBeVisible();
});

for (const { port, row, url } of [
  {
    port: 3210,
    row: 'Weather On',
    url: 'http://localhost:3210/weather-dashboard/',
  },
  { port: 49152, row: 'Fuel Off', url: 'http://localhost:49152/fuel-dashboard/' },
]) {
  test(`given reader port ${port} when selecting ${row} then its URL is selectable in the fixed footer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 560, height: 360 });
    await openManager({ page, enabled: { weather: true }, port });

    await page.getByRole('button', { name: row }).click();

    const footer = page.locator('footer');
    const address = footer.getByText(url, { exact: true });
    await expect(address).toHaveCSS('user-select', 'text');
    await expect(page.getByRole('link', { name: url })).toHaveCount(0);
    await expect(address).toBeInViewport();
    expect(await footer.evaluate((element) => element.getBoundingClientRect().bottom)).toBe(360);
  });
}

test('given Weather is selected when Copy URL is clicked then the clipboard receives the Weather address', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.documentElement.dataset.copied = text;
        },
      },
    });
  });
  await openManager({ page, enabled: {}, port: 3210 });
  await page.getByRole('button', { name: 'Weather Off' }).click();

  await page.getByRole('button', { name: 'Copy URL' }).click();

  await expect(page.locator('html')).toHaveAttribute(
    'data-copied',
    'http://localhost:3210/weather-dashboard/',
  );
});

test('given the reader has never started when selecting Weather then no local URL appears', async ({
  page,
}) => {
  await openManager({ page, enabled: {} });
  await page.getByRole('button', { name: 'Weather Off' }).click();

  await expect(page.getByRole('region', { name: 'Weather' })).not.toContainText(
    'http://localhost:',
  );
});

test('given the Weather URL is visible when the reader stops then the URL disappears', async ({
  page,
}) => {
  await openManager({ page, enabled: {}, port: 3210 });
  await page.getByRole('button', { name: 'Weather Off' }).click();
  const address = page.getByText('http://localhost:3210/weather-dashboard/', { exact: true });
  await expect(address).toBeVisible();

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('telemetry-reader-port', { detail: null }));
  });

  await expect(address).toHaveCount(0);
});

const newPreviews = [
  { title: 'Weather', src: /H2H_weather_dashboard/, width: 1596 },
  { title: 'Fuel', src: /H2H_fuel_dashboard/, width: 616 },
  { title: 'Spotter', src: /H2H_spotter_dashboard/, width: 1258 },
  { title: 'Traffic', src: /H2H_multiclass_traffic_dashboard/, width: 957 },
];

for (const { title, src, width } of newPreviews) {
  test(`given ${title} is off when its row is selected then its preview loads`, async ({
    page,
  }) => {
    await openManager({ page, enabled: {} });

    await page.getByRole('button', { name: `${title} Off` }).click();

    const preview = page.getByRole('img', { name: `${title} preview` });
    await expect(preview).toHaveAttribute('src', src);
    await expect(preview).toHaveJSProperty('naturalWidth', width);
  });
}

test('given all overlays are off when Car is enabled in Edit Layout then its appearance controls become available', async ({
  page,
}) => {
  await openManager({ page, enabled: {} });
  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await expect(page.getByRole('slider')).toHaveCount(0);

  await page.getByRole('switch', { name: 'Enabled' }).click();

  await expect(page.getByRole('slider', { name: 'Scale' })).toBeEnabled();
  await expect(page.getByRole('slider', { name: 'Background opacity' })).toBeEnabled();
});

const availabilityCases = [
  {
    initial: 'all overlays off',
    enabled: {},
    row: 'Traffic Off',
    updatedRow: 'Traffic On',
    action: 'Traffic turns on',
  },
  {
    initial: 'Car Dashboard and H2H on',
    enabled: { car: true, h2h: true },
    row: 'H2H On',
    updatedRow: 'H2H Off',
    action: 'H2H turns off',
  },
  {
    initial: 'only Car Dashboard on',
    enabled: { car: true, h2h: false },
    row: 'Car Dashboard On',
    updatedRow: 'Car Dashboard Off',
    action: 'Car Dashboard turns off',
  },
];

for (const { initial, enabled, row, updatedRow, action } of availabilityCases) {
  test(`given ${initial} when ${action} then Edit Layout remains available`, async ({ page }) => {
    await openManager({ page, enabled });
    await page.getByRole('button', { name: row }).click();
    await page.getByRole('switch', { name: 'Enabled' }).click();

    await expect(page.getByRole('button', { name: updatedRow, pressed: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
    await expect(page.getByRole('slider')).toHaveCount(0);
  });
}

test('given only H2H is on when it is turned off while editing then Save Layout remains available until saved', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: true } });

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await page.getByRole('button', { name: 'H2H On' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();
  await expect(page.getByRole('button', { name: 'H2H Off' })).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);

  await page.getByRole('button', { name: 'Save Layout' }).click();

  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
});

test('given only H2H is on when Car Dashboard is enabled while editing then it remains on after Save Layout', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: true } });

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();
  await expect(page.getByRole('button', { name: 'Car Dashboard On' })).toBeVisible();

  await page.getByRole('button', { name: 'Save Layout' }).click();

  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
  await expect(page.getByRole('switch', { name: 'Enabled' })).toBeChecked();
});

test('given Car is editable when background opacity reaches zero then the manager keeps the static image fully visible', async ({
  page,
}) => {
  await page.route('**/__preview', (route) => route.fulfill({ status: 204 }));
  await openManager({ page, enabled: { car: true } });
  await page.getByRole('button', { name: 'Edit Layout' }).click();
  const slider = page.getByRole('slider', { name: 'Background opacity' });
  await slider.press('Home');

  await expect(slider).toHaveValue('0');
  const preview = page.getByRole('img', { name: 'Car Dashboard preview' });
  await expect(preview).toHaveCSS('opacity', '1');
});

test('given a resize is in flight when the slider moves again then Save Layout waits for the latest preview', async ({
  page,
}) => {
  const firstPreview = Promise.withResolvers<void>();
  const releasePreview = Promise.withResolvers<void>();
  const previews: { overlay: string; scale: number; opacity: number }[] = [];
  await page.route('**/__preview', async (route) => {
    const preview = route.request().postDataJSON();
    previews.push(preview);

    if (preview.scale === 0.99) {
      firstPreview.resolve();
      await releasePreview.promise;
    }

    await route.fulfill({ status: 204 });
  });
  await openManager({ page, enabled: { car: true } });
  const slider = page.getByRole('slider', { name: 'Scale' });
  await expect(slider).toBeHidden();
  await page.getByRole('button', { name: 'Edit Layout' }).click();

  await slider.press('ArrowLeft');
  await firstPreview.promise;
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  const opacity = page.getByRole('slider', { name: 'Background opacity' });
  await opacity.press('ArrowLeft');
  await expect(slider).toHaveValue('97');
  const save = page.getByRole('button', { name: 'Save Layout' });
  await save.click();

  await expect(save).toBeDisabled();
  releasePreview.resolve();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
  expect(previews).toEqual([
    { overlay: 'car', scale: 0.99, opacity: 1 },
    { overlay: 'car', scale: 0.97, opacity: 0.99 },
  ]);

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await expect(slider).toHaveValue('97');
  await expect(opacity).toHaveValue('99');
});

test('given all overlays are off when Car Dashboard is enabled in normal mode then the timing sheet shows it on', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: false } });

  await page.getByRole('switch', { name: 'Enabled' }).click();

  await expect(page.getByRole('button', { name: 'Car Dashboard On' })).toBeVisible();
});

test('given the overlays are visible when Ctrl and Space are pressed then the hide switch turns on', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });

  await pressGlobalShortcut(page);

  await expect(page.getByRole('switch', { name: 'Hide overlays' })).toBeChecked();
});

test('given Hide overlays is on after a click when Ctrl and Space are pressed then the hide switch turns off', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });
  const hide = page.getByRole('switch', { name: 'Hide overlays' });
  await hide.click();
  await expect(hide).toBeChecked();

  await pressGlobalShortcut(page);

  await expect(hide).not.toBeChecked();
});

test('given Edit Layout is on when Ctrl and Space are pressed then the hide switch stays off', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });
  await page.getByRole('button', { name: 'Edit Layout' }).click();
  const hide = page.getByRole('switch', { name: 'Hide overlays' });
  await expect(hide).toBeDisabled();

  await pressGlobalShortcut(page);

  await expect(hide).not.toBeChecked();
});

test('given a hide command is in flight when Ctrl and Space are pressed then the manager sends one hide command', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });
  await holdHideCommands(page);
  const hide = page.getByRole('switch', { name: 'Hide overlays' });
  await hide.click();
  await expect(hide).toBeDisabled();

  await pressGlobalShortcut(page);

  await page.evaluate(() => Reflect.get(window, 'releaseHideCommands')());
  await expect(hide).toBeChecked();
  expect(await page.evaluate(() => Reflect.get(window, 'hideCommandCount')())).toBe(1);
});

test('given the manager is open when the header renders then it shows the Ctrl and Space keys', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });

  const keys = page.locator('header kbd');
  await expect(keys).toHaveText(['Ctrl', 'Space']);
  await expect(page.locator('header span:has(kbd)')).toHaveCSS('opacity', '1');
});

test('given Edit Layout is on when the header renders then it shows the disabled Ctrl and Space keys', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true } });
  await page.getByRole('button', { name: 'Edit Layout' }).click();

  const keys = page.locator('header kbd');
  await expect(keys).toHaveText(['Ctrl', 'Space']);
  await expect(page.locator('header span:has(kbd)')).toHaveCSS('opacity', '0.5');
});
