// Verifies loss, retry timing and cancellation at the EventSource boundary.
import { afterEach, expect, test, vi } from 'vitest';

import { subscribeDashboardStream } from '#common/utils/subscribe-dashboard-stream.ts';

const mockEventSource = () => {
  const connection = {
    onmessage: vi.fn<(event: { data: string }) => void>(),
    onerror: vi.fn<() => void>(),
    close: vi.fn<() => void>(),
  };

  const connect = vi.fn<(url: string) => void>();
  vi.stubGlobal(
    'EventSource',
    class {
      constructor(url: string) {
        connect(url);

        return connection;
      }
    },
  );

  return { connect, connection };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('given Weather received telemetry when the stream disconnects then it clears the data and retries after five seconds', () => {
  vi.useFakeTimers();
  const { connect, connection } = mockEventSource();
  const onData = vi.fn<(data: { trackTemperatureC: number } | null) => void>();
  subscribeDashboardStream({ dashboard: 'weather', onData });
  connection.onmessage({ data: '{"data":{"trackTemperatureC":23.9}}' });
  expect(onData).toHaveBeenLastCalledWith({ trackTemperatureC: 23.9 });

  connection.onerror();
  expect(connection.close).toHaveBeenCalledOnce();
  expect(onData).toHaveBeenLastCalledWith(null);
  vi.advanceTimersByTime(4_999);
  expect(connect).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1);
  expect(connect.mock.calls).toEqual([['/sse/weather'], ['/sse/weather']]);
});

test('given Fuel has a pending reconnect when leaving the normal page then it does not reconnect', () => {
  vi.useFakeTimers();
  const { connect, connection } = mockEventSource();
  const unsubscribe = subscribeDashboardStream({ dashboard: 'fuel', onData: () => {} });
  connection.onerror();

  unsubscribe();
  vi.advanceTimersByTime(5_000);

  expect(connect).toHaveBeenCalledExactlyOnceWith('/sse/fuel');
});
