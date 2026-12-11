// Subscribes to normal dashboard telemetry and reports its loss before retrying.
const RETRY_DELAY_MS = 5_000;

type Subscription<T> = {
  dashboard: string;
  onData: (data: T | null) => void;
};

export const subscribeDashboardStream = <T>({ dashboard, onData }: Subscription<T>) => {
  let stream: EventSource;
  let retry: ReturnType<typeof setTimeout>;

  const connect = () => {
    stream = new EventSource(`/sse/${dashboard}`);
    stream.onmessage = (event) => {
      // JUSTIFICATION: The local dashboard endpoints send their typed payloads wrapped in { data }.
      const payload = JSON.parse(event.data) as { data: T };
      onData(payload.data);
    };

    stream.onerror = () => {
      stream.close();
      onData(null);
      clearTimeout(retry);
      retry = setTimeout(connect, RETRY_DELAY_MS);
    };
  };

  connect();

  return () => {
    clearTimeout(retry);
    stream.close();
  };
};
