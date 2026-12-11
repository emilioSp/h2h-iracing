// Verifies the manager in Chromium with the native command boundary simulated.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const managerUrl = 'http://127.0.0.1:4177';

type Overlay = 'car' | 'h2h' | 'weather' | 'fuel' | 'spotter' | 'traffic';

type EnabledStates = Record<Overlay, boolean>;

type OpenManagerInput = {
  page: Page;
  enabled: Partial<EnabledStates>;
};

const openManager = async ({ page, enabled }: OpenManagerInput) => {
  const initialStates: EnabledStates = {
    car: false,
    h2h: false,
    weather: false,
    fuel: false,
    spotter: false,
    traffic: false,
    ...enabled,
  };

  await page.addInitScript((initial) => {
    const overlays = Object.fromEntries(
      Object.entries(initial).map(([id, enabled]) => [id, { enabled, editable: false, scale: 1 }]),
    );

    const view = { overlays, editing: false, scale_range: [25, 150] };
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      value: {
        invoke: async (
          command: string,
          args: { overlay: Overlay; enabled: boolean; scale: number },
        ) => {
          switch (command) {
            case 'get_manager':
              return view;
            case 'edit_layout':
              view.editing = true;

              for (const overlay of Object.values(overlays)) overlay.editable = overlay.enabled;

              return view;
            case 'preview_overlay_scale':
              await fetch('/__preview-scale', { method: 'POST', body: JSON.stringify(args) });
              overlays[args.overlay].scale = args.scale;

              return;
            case 'save_layout':
              view.editing = false;

              for (const overlay of Object.values(overlays)) overlay.editable = false;

              return view;
            case 'set_overlay_enabled':
              overlays[args.overlay].enabled = args.enabled;

              return view;
            default:
              throw new Error(`Unexpected native command: ${command}`);
          }
        },
      },
    });
  }, initialStates);

  await page.goto(managerUrl);
  await expect(page.getByRole('switch', { name: 'Enabled' })).toBeVisible();
};

test('given Car Dashboard is on and H2H is off when the manager opens then it shows the Car timing sheet', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: true, h2h: false } });

  await expect(page.getByRole('img', { name: 'H2H logo' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'H2H iRacing Overlay' })).toBeVisible();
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

test('given all overlays are off when the timing sheet opens then Edit Layout is visible but disabled', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: false } });

  const edit = page.getByRole('button', { name: 'Edit Layout' });
  await expect(edit).toBeVisible();
  await expect(edit).toBeDisabled();
});

const availabilityCases = [
  {
    initial: 'all overlays off',
    enabled: {},
    row: 'Traffic Off',
    updatedRow: 'Traffic On',
    action: 'Traffic turns on',
    available: true,
  },
  {
    initial: 'Car Dashboard and H2H on',
    enabled: { car: true, h2h: true },
    row: 'H2H On',
    updatedRow: 'H2H Off',
    action: 'H2H turns off',
    available: true,
  },
  {
    initial: 'only Car Dashboard on',
    enabled: { car: true, h2h: false },
    row: 'Car Dashboard On',
    updatedRow: 'Car Dashboard Off',
    action: 'Car Dashboard turns off',
    available: false,
  },
];

for (const { initial, enabled, row, updatedRow, action, available } of availabilityCases) {
  test(`given ${initial} when ${action} then Edit Layout is ${available ? 'enabled' : 'disabled'}`, async ({
    page,
  }) => {
    await openManager({ page, enabled });
    await page.getByRole('button', { name: row }).click();
    await page.getByRole('switch', { name: 'Enabled' }).click();

    await expect(page.getByRole('button', { name: updatedRow, pressed: true })).toBeVisible();
    const edit = page.getByRole('button', { name: 'Edit Layout' });
    await expect(edit).toBeVisible();
    await expect(edit).toBeEnabled({ enabled: available });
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

  await page.getByRole('button', { name: 'Save Layout' }).click();

  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeDisabled();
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

test('given a resize is in flight when the slider moves again then Save Layout waits for the latest preview', async ({
  page,
}) => {
  const firstPreview = Promise.withResolvers<void>();
  const releasePreview = Promise.withResolvers<void>();
  const previews: { overlay: string; scale: number }[] = [];
  await page.route('**/__preview-scale', async (route) => {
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
  await expect(slider).toHaveValue('97');
  const save = page.getByRole('button', { name: 'Save Layout' });
  await save.click();

  await expect(save).toBeDisabled();
  releasePreview.resolve();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
  expect(previews).toEqual([
    { overlay: 'car', scale: 0.99 },
    { overlay: 'car', scale: 0.97 },
  ]);

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await expect(slider).toHaveValue('97');
});

test('given all overlays are off when Car Dashboard is enabled in normal mode then the timing sheet shows it on', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: false } });

  await page.getByRole('switch', { name: 'Enabled' }).click();

  await expect(page.getByRole('button', { name: 'Car Dashboard On' })).toBeVisible();
});
