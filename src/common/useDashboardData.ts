// Loads fixed Edit Layout data or subscribes to normal telemetry for each dashboard.
import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';

import { isDashboardPreview } from '#common/utils/is-dashboard-preview.ts';
import { loadDashboardPreview } from '#common/utils/load-dashboard-preview.ts';
import { subscribeDashboardStream } from '#common/utils/subscribe-dashboard-stream.ts';

export const useDashboardData = <T>(dashboard: string) => {
  const preview = isDashboardPreview();
  const desktop = isTauri();
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    if (preview) return loadDashboardPreview<T>({ onData: setData });

    return subscribeDashboardStream<T>({ dashboard, onData: setData });
  }, [dashboard, preview]);

  const hasData = data !== null;
  useEffect(() => {
    if (!desktop) return;
    void invoke<void>('set_overlay_visibility', { hasData }).catch(console.error);
  }, [desktop, hasData]);

  return { data, preview, showWelcome: !desktop && !preview };
};
