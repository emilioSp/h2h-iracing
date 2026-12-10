// Renders the timing sheet and sends activation and layout actions to Tauri.
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';

import carPreview from '#car-preview';
import h2hPreview from '#h2h-preview';
import { OverlaySelector } from '#overlay-manager/components/OverlaySelector.tsx';
import { OverlayListLayout } from '#overlay-manager/layouts/OverlayListLayout.tsx';
import { OverlayManagerHeader } from '#overlay-manager/layouts/OverlayManagerHeader.tsx';
import { OverlayPreviewLayout } from '#overlay-manager/layouts/OverlayPreviewLayout.tsx';

const overlays = [
  { id: 'car', title: 'Car Dashboard', preview: carPreview },
  { id: 'h2h', title: 'H2H', preview: h2hPreview },
] as const;

type Overlay = (typeof overlays)[number];

type ManagerView = Record<Overlay['id'], boolean> & { editing: boolean };

export const OverlayManager = () => {
  const [selected, setSelected] = useState<Overlay>(overlays[0]);
  const [view, setView] = useState<ManagerView>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void invoke<ManagerView>('get_manager').then(setView, (cause) => setError(String(cause)));
  }, []);

  const run = async (operation: Promise<ManagerView>) => {
    setPending(true);
    setError('');

    try {
      setView(await operation);
    } catch (cause) {
      setError(String(cause));
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="min-h-screen bg-sheet text-neutral-50 scheme-dark [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-accent">
      <OverlayManagerHeader
        editing={view?.editing ?? false}
        disabled={!view || pending || (!view.editing && !view.car && !view.h2h)}
        onLayoutAction={() => void run(invoke(view?.editing ? 'save_layout' : 'edit_layout'))}
      />
      {error && (
        <p role="alert" className="border-b border-rule px-3.5 py-2">
          {error}
        </p>
      )}
      {view ? (
        <div className="grid grid-cols-[30%_minmax(0,1fr)]">
          <OverlayListLayout>
            {overlays.map((overlay) => (
              <OverlaySelector
                key={overlay.id}
                title={overlay.title}
                selected={overlay === selected}
                enabled={view[overlay.id]}
                onSelect={() => setSelected(overlay)}
              />
            ))}
          </OverlayListLayout>
          <OverlayPreviewLayout
            title={selected.title}
            preview={selected.preview}
            enabled={view[selected.id]}
            disabled={pending}
            onEnabledChange={(enabled) =>
              void run(invoke('set_overlay_enabled', { overlay: selected.id, enabled }))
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
    </main>
  );
};
