// Reads and watches the managed reader port independently of layout commands.
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export const watchTelemetryReader = (onPort: (port: number | null) => void) => {
  let active = true;
  let receivedUpdate = false;

  const listener = listen<number | null>('telemetry-reader-port', ({ payload }) => {
    receivedUpdate = true;

    if (active) onPort(payload);
  });

  void listener
    .then(async () => {
      if (!active || receivedUpdate) return;

      const port = await invoke<number | null>('get_telemetry_reader_port');

      // A newer event can arrive while the initial snapshot is in flight.
      if (active && !receivedUpdate) onPort(port);
    })
    .catch(console.error);

  return () => {
    active = false;
    void listener.then((unlisten) => unlisten()).catch(console.error);
  };
};
