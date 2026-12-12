// Adds a drag frame to a dashboard when Tauri enables layout editing on the page.
import { isTauri } from '@tauri-apps/api/core';
import type { ReactNode } from 'react';

import { isDashboardPreview } from '#common/utils/is-dashboard-preview.ts';

const opacity = new URLSearchParams(window.location.search).get('opacity');

if (opacity !== null && isTauri()) {
  document.documentElement.style.setProperty('--background-opacity', opacity);
}

type Props = {
  title: string;
  children: ReactNode;
};

export const OverlayEditFrame = ({ title, children }: Props) => (
  <>
    {children}
    {isTauri() && isDashboardPreview() && (
      <div
        data-tauri-drag-region=""
        className="fixed inset-0 z-[2147483647] box-border cursor-move border-2 border-[#83e69c] bg-black/[8%]"
      >
        <span className="pointer-events-none absolute top-0 left-0 bg-[#83e69c] px-2 py-1 text-[#101610] [font:700_14px_system-ui]">
          {title}
        </span>
      </div>
    )}
  </>
);
