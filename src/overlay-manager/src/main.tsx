// Mounts the React manager in Tauri's management window.
import { createRoot } from 'react-dom/client';

import { OverlayManager } from '#overlay-manager/OverlayManager.tsx';

import '#overlay-manager/styles.css';

const root = document.getElementById('root');

if (!root) throw new Error('Missing overlay manager root');

createRoot(root).render(<OverlayManager />);
