// Verifies the manager in Chromium with the native command boundary simulated.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const managerUrl = 'http://127.0.0.1:4177';

type Overlay = 'car' | 'h2h';

type EnabledStates = Record<Overlay, boolean>;

type OpenManagerInput = {
  page: Page;
  enabled: EnabledStates;
};

const openManager = async ({ page, enabled }: OpenManagerInput) => {
  await page.addInitScript((initial) => {
    const view = { ...initial, editing: false };
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      value: {
        invoke: async (command: string, args: { overlay: Overlay; enabled: boolean }) => {
          switch (command) {
            case 'get_manager':
              return view;
            case 'edit_layout':
              view.editing = true;

              return view;
            case 'save_layout':
              view.editing = false;

              return view;
            case 'set_overlay_enabled':
              view[args.overlay] = args.enabled;

              return view;
            default:
              throw new Error(`Unexpected native command: ${command}`);
          }
        },
      },
    });
  }, enabled);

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

test('given both overlays are off when the timing sheet opens then Edit Layout is visible but disabled', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: false } });

  const edit = page.getByRole('button', { name: 'Edit Layout' });
  await expect(edit).toBeVisible();
  await expect(edit).toBeDisabled();
});

const availabilityCases = [
  {
    initial: 'both off',
    enabled: { car: false, h2h: false },
    row: 'H2H Off',
    updatedRow: 'H2H On',
    action: 'H2H turns on',
    available: true,
  },
  {
    initial: 'both on',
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

test('given both overlays are off when Car Dashboard is enabled in normal mode then the timing sheet shows it on', async ({
  page,
}) => {
  await openManager({ page, enabled: { car: false, h2h: false } });

  await page.getByRole('switch', { name: 'Enabled' }).click();

  await expect(page.getByRole('button', { name: 'Car Dashboard On' })).toBeVisible();
});
