// Chooses fixed preview, Tauri events or same-origin telemetry for each dashboard.
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useEffect, useState } from 'react';

import { DASHBOARD_TELEMETRY_EVENT } from '#common/constants/dashboard-telemetry-event.ts';
import type { DashboardType } from '#common/constants/dashboard-type.ts';
import { isDashboardPreview } from '#common/utils/is-dashboard-preview.ts';
import { loadDashboardPreview } from '#common/utils/load-dashboard-preview.ts';
import { subscribeStandaloneDashboard } from '#common/utils/subscribe-standalone-dashboard.ts';

export const useDashboardData = <T>(dashboard: DashboardType) => {
  const preview = isDashboardPreview();
  const desktop = isTauri();
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    if (preview) return loadDashboardPreview<T>({ onData: setData });

    if (!desktop) return subscribeStandaloneDashboard<T>({ dashboard, onData: setData });

    let listening = true;

    const subscription = listen<T | null>(
      DASHBOARD_TELEMETRY_EVENT,
      ({ payload }) => {
        if (listening) setData(payload);
      },
      { target: dashboard },
    ).catch(console.error);

    return () => {
      listening = false;
      void subscription.then((unlisten) => unlisten?.()).catch(console.error);
    };
  }, [dashboard, desktop, preview]);

  // Re-report on every update so an overlay hidden by the manager shows again on the next value.
  useEffect(() => {
    if (!desktop) return;
    void invoke<void>('set_overlay_visibility', { hasData: data !== null }).catch(console.error);
  }, [desktop, data]);

  return { data, preview, showWelcome: !preview && !desktop };
};
