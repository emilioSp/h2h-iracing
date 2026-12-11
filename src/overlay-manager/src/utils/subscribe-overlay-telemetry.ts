// Routes named SSE updates and stream loss to the matching desktop overlay windows.
import { emitTo } from '@tauri-apps/api/event';

import { DASHBOARD_TELEMETRY_EVENT } from '#common/constants/dashboard-telemetry-event.ts';

const RETRY_DELAY_MS = 5_000;

type LiveSubscription = { port: number | null; query: string };

export const subscribeOverlayTelemetry = ({ port, query }: LiveSubscription) => {
  const dashboards = new URLSearchParams(query).getAll('dashboard');

  const clearTelemetry = () => {
    for (const dashboard of dashboards) {
      void emitTo(dashboard, DASHBOARD_TELEMETRY_EVENT, null).catch(console.error);
    }
  };

  if (port === null) {
    clearTelemetry();

    return;
  }

  const url = `http://127.0.0.1:${port}/sse?${query}`;
  let stream: EventSource | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    const connection = new EventSource(url);
    stream = connection;

    for (const dashboard of dashboards) {
      connection.addEventListener(dashboard, (event: MessageEvent<string>) => {
        if (stream !== connection) return;

        // JUSTIFICATION: The local SSE endpoint wraps each dashboard payload in { data }.
        const { data } = JSON.parse(event.data) as { data: unknown };
        void emitTo(dashboard, DASHBOARD_TELEMETRY_EVENT, data).catch(console.error);
      });
    }

    connection.onerror = () => {
      if (stream !== connection) return;

      connection.close();
      stream = undefined;

      clearTelemetry();
      retry = setTimeout(connect, RETRY_DELAY_MS);
    };
  };

  connect();

  return () => {
    clearTimeout(retry);

    stream?.close();
    stream = undefined;
  };
};
