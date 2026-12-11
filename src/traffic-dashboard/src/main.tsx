// Mounts the traffic dashboard when its browser page opens.
import { createRoot } from 'react-dom/client';

import { OverlayEditFrame } from '#common/OverlayEditFrame.tsx';
import { assertRootElement } from '#common/utils/assert-root-element.ts';
import { App } from '#traffic-dashboard/App.tsx';

const root = document.getElementById('root');

assertRootElement(root);

createRoot(root).render(
  <OverlayEditFrame title="Traffic">
    <App />
  </OverlayEditFrame>,
);
