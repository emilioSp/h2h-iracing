// Simulates the native overlay listener and visibility commands in browser tests.
import type { Page } from '@playwright/test';

import type { DashboardType } from '#common/constants/dashboard-type.ts';

export type DashboardEvent = {
  target: { kind: string; label: DashboardType };
  event: string;
  payload: unknown;
};

type OverlayPage = { page: Page; dashboard: DashboardType };

export const emulateDesktopOverlay = async ({ page, dashboard }: OverlayPage) => {
  await page.addInitScript((label) => {
    Reflect.set(window, 'isTauri', true);
    // The manager relays the global hide switch through this flag in the simulated native host.
    Reflect.set(window, '__overlayHidden', false);

    const callbacks: ((event: { payload: unknown }) => void)[] = [];
    Reflect.set(window, '__TAURI_INTERNALS__', {
      transformCallback: (callback: (event: { payload: unknown }) => void) => callbacks.push(callback) - 1,
      invoke: async (command: string, args: { hasData: boolean; event: string; target: { kind: string; label: string }; handler: number }) => {
        switch (command) {
          case 'set_overlay_visibility':
            document.documentElement.dataset.visibility = String(
              args.hasData && Reflect.get(window, '__overlayHidden') !== true,
            );
            return;
          case 'plugin:event|listen':
            if (args.target.kind !== 'AnyLabel' || args.target.label !== label) {
              throw new Error('Expected a listener targeted to this overlay');
            }
            window.addEventListener(args.event, (event) => {
              if (event instanceof CustomEvent) callbacks[args.handler]?.({ payload: event.detail });
            });
            document.documentElement.dataset.listening = args.event;
            return args.handler;
          default:
            throw new Error(`Unexpected native command: ${command}`);
        }
      },
    });
  }, dashboard);
};
