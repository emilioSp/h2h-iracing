// Verifies that closing a standalone subscription leaves no active work behind.
import { afterEach, expect, it, vi } from 'vitest';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { subscribeStandaloneDashboard } from '#common/utils/subscribe-standalone-dashboard.ts';

class MockEventSource extends EventTarget {
  static opened: MockEventSource[] = [];
  close = vi.fn<() => void>();
  onerror?: () => void;

  constructor() {
    super();
    MockEventSource.opened.push(this);
  }
}

afterEach(() => {
  MockEventSource.opened = [];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('given Weather has a pending retry when the subscription is removed then no replacement stream opens', () => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', MockEventSource);

  const unsubscribe = subscribeStandaloneDashboard({
    dashboard: dashboardType.WEATHER,
    onData: () => {},
  });

  const [stream] = MockEventSource.opened;

  if (!stream?.onerror) throw new Error('Expected an active stream error handler');
  stream.onerror();

  unsubscribe();
  vi.advanceTimersByTime(5_000);

  expect(MockEventSource.opened).toEqual([stream]);
});

it('given Weather is streaming when the subscription is removed then its closed stream cannot deliver queued data', () => {
  vi.stubGlobal('EventSource', MockEventSource);
  const onData = vi.fn<(data: { airTemperatureC: number } | null) => void>();
  const unsubscribe = subscribeStandaloneDashboard({ dashboard: dashboardType.WEATHER, onData });
  const [stream] = MockEventSource.opened;

  if (!stream) throw new Error('Expected an active stream');
  stream.dispatchEvent(
    new MessageEvent(dashboardType.WEATHER, { data: '{"data":{"airTemperatureC":24.5}}' }),
  );

  unsubscribe();
  stream.dispatchEvent(
    new MessageEvent(dashboardType.WEATHER, { data: '{"data":{"airTemperatureC":26}}' }),
  );

  expect(stream.close).toHaveBeenCalledOnce();
  expect(onData.mock.calls).toEqual([[{ airTemperatureC: 24.5 }]]);
});
