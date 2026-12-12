// Watches the desktop global shortcut and reports every press to the manager.
import { listen } from '@tauri-apps/api/event';

export const watchOverlayShortcut = (onPress: () => void) => {
  const listener = listen('toggle-overlays', () => onPress());

  return () => {
    void listener.then((unlisten) => unlisten()).catch(console.error);
  };
};
