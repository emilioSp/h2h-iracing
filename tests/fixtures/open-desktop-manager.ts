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
      Object.entries(initial).map(([id, enabled]) => [id, { enabled, editable: false, scale: 1, opacity: 1 }]),
    );

    const view = { overlays, editing: false, hidden: false, scale_range: [25, 150] };
    // Native commands answer with a fresh copy, as the real IPC boundary does.
    const snapshot = () => structuredClone(view);
    const callbacks: ((event: { payload: number | null }) => void)[] = [];
    const listeners: string[] = [];
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      value: {
        transformCallback: (callback: (event: { payload: number | null }) => void) => callbacks.push(callback) - 1,
        invoke: async (
          command: string,
          args: { overlay: Overlay; enabled: boolean; scale: number; opacity: number; hidden: boolean; handler: number; event: string },
        ) => {
          switch (command) {
            case 'get_telemetry_reader_port':
              return port;
            case 'plugin:event|listen':
              listeners.push(args.event);
              document.documentElement.dataset.listeners = listeners.join(' ');
              window.addEventListener(args.event, (event) => {
                if (event instanceof CustomEvent) callbacks[args.handler]?.({ payload: event.detail });
              });
              return args.handler;
            case 'get_manager':
              return snapshot();
            case 'edit_layout':
              view.editing = true;

              for (const overlay of Object.values(overlays)) overlay.editable = overlay.enabled;

              return snapshot();
            case 'preview_overlay':
              await fetch('/__preview', { method: 'POST', body: JSON.stringify(args) });
              overlays[args.overlay].scale = args.scale;
              overlays[args.overlay].opacity = args.opacity;

              return;
            case 'save_layout':
              view.editing = false;

              for (const overlay of Object.values(overlays)) overlay.editable = false;

              return snapshot();
            case 'set_overlay_enabled':
              overlays[args.overlay].enabled = args.enabled;

              return snapshot();
            case 'set_overlays_hidden':
              view.hidden = args.hidden;
              await Reflect.get(window, 'relayOverlayHidden')?.(args.hidden);

              return snapshot();
            case 'plugin:event|emit_to':
              return Reflect.get(window, 'relayDashboardEvent')?.(args);
            default:
              throw new Error(`Unexpected native command: ${command}`);
          }
        },
      },
    });
  }, { initial: initialStates, port: port ?? null });

  await page.goto(managerUrl);
  await expect(page.getByRole('switch', { name: 'Enabled' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-listeners', /toggle-overlays/);
};

