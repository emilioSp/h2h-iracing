// Renders the timing sheet and sends activation and layout actions to Tauri.
import { invoke } from '@tauri-apps/api/core';
import { Circle } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { OverlayFooter } from '#overlay-manager/components/OverlayFooter.tsx';
import { OverlaySelector } from '#overlay-manager/components/OverlaySelector.tsx';
import { OverlayListLayout } from '#overlay-manager/layouts/OverlayListLayout.tsx';
import { OverlayManagerHeader } from '#overlay-manager/layouts/OverlayManagerHeader.tsx';
import {
  type Appearance,
  OverlayPreviewLayout,
} from '#overlay-manager/layouts/OverlayPreviewLayout.tsx';
import { subscribeOverlayTelemetry } from '#overlay-manager/utils/subscribe-overlay-telemetry.ts';
import { watchOverlayShortcut } from '#overlay-manager/utils/watch-overlay-shortcut.ts';
import { watchTelemetryReader } from '#overlay-manager/utils/watch-telemetry-reader.ts';

import carPreview from '../../../docs/H2H_car_telemetry_dashboard.jpg';
import h2hPreview from '../../../docs/H2H_dashboard.jpg';
import fuelPreview from '../../../docs/H2H_fuel_dashboard.png';
import trafficPreview from '../../../docs/H2H_multiclass_traffic_dashboard.png';
import spotterPreview from '../../../docs/H2H_spotter_dashboard.png';
import weatherPreview from '../../../docs/H2H_weather_dashboard.jpg';

const overlays = [
  { id: dashboardType.CAR, title: 'Car Dashboard', preview: carPreview },
  { id: dashboardType.H2H, title: 'H2H', preview: h2hPreview },
  { id: dashboardType.WEATHER, title: 'Weather', preview: weatherPreview },
  { id: dashboardType.FUEL, title: 'Fuel', preview: fuelPreview },
  { id: dashboardType.SPOTTER, title: 'Spotter', preview: spotterPreview },
  { id: dashboardType.TRAFFIC, title: 'Traffic', preview: trafficPreview },
] as const;

type Overlay = (typeof overlays)[number];

type OverlayId = Overlay['id'];

type OverlayView = Appearance & {
  enabled: boolean;
  editable: boolean;
};

type ManagerView = {
  overlays: Record<OverlayId, OverlayView>;
  editing: boolean;
  hidden: boolean;
  scale_range: [number, number];
};

export const OverlayManager = () => {
  const [selected, setSelected] = useState<Overlay>(overlays[0]);
  const [view, setView] = useState<ManagerView>();
  const [port, setPort] = useState<number | null>(null);
  const [isTauriCommandPending, setIsTauriCommandPending] = useState(false);
  const [error, setError] = useState('');

  const [previewAppearances, setPreviewAppearances] = useState<
    Partial<Record<OverlayId, Appearance>>
  >({});

  const queuedAppearances = useRef(new Map<OverlayId, Appearance>());
  const applyingAppearances = useRef<Promise<void> | null>(null);

  useEffect(() => {
    void invoke<ManagerView>('get_manager').then(setView, (cause) => setError(String(cause)));
  }, []);

  useEffect(() => watchTelemetryReader(setPort), []);

  const liveQuery =
    view && !view.editing
      ? overlays
          .filter(({ id }) => view.overlays[id].enabled)
          .map(({ id }) => `dashboard=${id}`)
          .join('&')
      : '';

  useEffect(() => {
    if (!liveQuery) return;

    return subscribeOverlayTelemetry({ port, query: liveQuery });
  }, [port, liveQuery]);

  const run = async (operation: () => Promise<ManagerView>) => {
    setIsTauriCommandPending(true);
    setError('');

    try {
      setView(await operation());
    } catch (cause) {
      setError(String(cause));
    } finally {
      setIsTauriCommandPending(false);
    }
  };

  const applyQueuedAppearances = async () => {
    for (const [overlay, appearance] of queuedAppearances.current) {
      queuedAppearances.current.delete(overlay);

      try {
        await invoke('preview_overlay', { overlay, ...appearance });
        setView(
          (current) =>
            current && {
              ...current,
              overlays: {
                ...current.overlays,
                [overlay]: { ...current.overlays[overlay], ...appearance },
              },
            },
        );
      } catch (cause) {
        setError(String(cause));
      }

      if (!queuedAppearances.current.has(overlay)) {
        setPreviewAppearances((current) => ({ ...current, [overlay]: undefined }));
      }
    }
  };

  const previewAppearance = (appearance: Appearance) => {
    const { id } = selected;
    setError('');
    setPreviewAppearances((current) => ({ ...current, [id]: appearance }));
    // Keep at most one waiting value per overlay while a preview update is in flight.
    queuedAppearances.current.set(id, appearance);
    applyingAppearances.current ??= applyQueuedAppearances().finally(() => {
      applyingAppearances.current = null;
    });
  };

  const hiddenDisabled = !view || isTauriCommandPending || view.editing;

  const setOverlaysHidden = (hidden: boolean) =>
    void run(() => invoke<ManagerView>('set_overlays_hidden', { hidden }));

  // Read the latest state when the shortcut fires and asks to invert the switch
  const toggleOverlaysHidden = useEffectEvent(() => {
    if (hiddenDisabled || !view) return;

    setOverlaysHidden(!view.hidden);
  });

  useEffect(() => watchOverlayShortcut(toggleOverlaysHidden), []);

  const changeLayoutMode = async () => {
    if (!view?.editing) return invoke<ManagerView>('edit_layout');

    await applyingAppearances.current;

    return invoke<ManagerView>('save_layout');
  };

  const url = port === null ? null : `http://localhost:${port}/${selected.id}-dashboard/`;

  return (
    <main className="grid h-screen grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] bg-sheet text-neutral-50 scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-accent">
      <OverlayManagerHeader
        hidden={view?.hidden ?? false}
        editing={view?.editing ?? false}
        hiddenDisabled={hiddenDisabled}
        layoutDisabled={
          !view ||
          isTauriCommandPending ||
          view.hidden ||
          (!view.editing && !Object.values(view.overlays).some(({ enabled }) => enabled))
        }
        onHiddenChange={setOverlaysHidden}
        onLayoutAction={() => void run(changeLayoutMode)}
      />
      <p
        role="status"
        className="grid grid-cols-[auto_1fr] items-center gap-2 border-b border-rule px-3.5 py-2 text-sm"
      >
        <Circle
          aria-hidden="true"
          size={10}
          fill="currentColor"
          className={`motion-safe:transition-colors motion-safe:duration-200 ${port === null ? 'text-red-500' : 'text-enabled'}`}
        />
        {port === null ? 'Telemetry reader stopped' : 'Telemetry reader started'}
      </p>
      {error && (
        <p role="alert" className="border-b border-rule px-3.5 py-2">
          {error}
        </p>
      )}
      {view ? (
        <div className="row-start-4 grid grid-cols-[30%_minmax(0,1fr)] overflow-auto">
          <OverlayListLayout>
            {overlays.map((overlay) => (
              <OverlaySelector
                key={overlay.id}
                title={overlay.title}
                selected={overlay === selected}
                enabled={view.overlays[overlay.id].enabled}
                onSelect={() => setSelected(overlay)}
              />
            ))}
          </OverlayListLayout>
          <OverlayPreviewLayout
            title={selected.title}
            preview={selected.preview}
            enabled={view.overlays[selected.id].enabled}
            disabled={isTauriCommandPending}
            editable={view.overlays[selected.id].editable}
            appearance={previewAppearances[selected.id] ?? view.overlays[selected.id]}
            scaleRange={view.scale_range}
            onAppearanceChange={previewAppearance}
            onEnabledChange={(enabled) =>
              void run(() => invoke('set_overlay_enabled', { overlay: selected.id, enabled }))
            }
          />
        </div>
      ) : (
        !error && (
          <p role="status" className="p-3.5">
            Loading overlays…
          </p>
        )
      )}
      {view && url && <OverlayFooter key={url} url={url} />}
    </main>
  );
};
