// Subscribes a browser overlay to its same-origin telemetry stream until unmounted.
import type { DashboardType } from '#common/constants/dashboard-type.ts';

const RETRY_DELAY_MS = 5_000;

type Subscription<T> = {
  dashboard: DashboardType;
  onData: (data: T | null) => void;
};

export const subscribeStandaloneDashboard = <T>({ dashboard, onData }: Subscription<T>) => {
  let stream: EventSource | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    const connection = new EventSource(`/sse?dashboard=${dashboard}`);
    stream = connection;

    connection.addEventListener(dashboard, (event: MessageEvent<string>) => {
      if (stream !== connection) return;

      // JUSTIFICATION: The local SSE endpoint wraps each named dashboard payload in { data }.
      const { data } = JSON.parse(event.data) as { data: T };
      onData(data);
    });

    connection.onerror = () => {
      if (stream !== connection) return;

      connection.close();
      stream = undefined;
      onData(null);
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
