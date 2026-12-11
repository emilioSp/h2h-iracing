// Opens the manager in browser tests with its native commands simulated.
import { expect, type Page } from '@playwright/test';

const managerUrl = 'http://127.0.0.1:4177';

type Overlay = 'car' | 'h2h' | 'weather' | 'fuel' | 'spotter' | 'traffic';

type EnabledStates = Record<Overlay, boolean>;

type OpenManagerInput = {
  page: Page;
  enabled: Partial<EnabledStates>;
  port?: number;
};

export const openManager = async ({ page, enabled, port }: OpenManagerInput) => {
  const initialStates: EnabledStates = {
    car: false,
    h2h: false,
    weather: false,
    fuel: false,
    spotter: false,
    traffic: false,
    ...enabled,
  };

  await page.addInitScript(({ initial, port }) => {
    const overlays = Object.fromEntries(
      Object.entries(initial).map(([id, enabled]) => [id, { enabled, editable: false, scale: 1 }]),
    );

    const view = { port, overlays, editing: false, scale_range: [25, 150] };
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
            case 'plugin:event|emit_to':
              return Reflect.get(window, 'relayDashboardEvent')(args);
            default:
              throw new Error(`Unexpected native command: ${command}`);
          }
        },
      },
    });
  }, { initial: initialStates, port: port ?? null });

  await page.goto(managerUrl);
  await expect(page.getByRole('switch', { name: 'Enabled' })).toBeVisible();
};

