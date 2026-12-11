// Adds a drag frame to a dashboard when Tauri enables layout editing on the page.
import type { ReactNode } from 'react';

type Props = {
  title: string;
  children: ReactNode;
};

export const OverlayEditFrame = ({ title, children }: Props) => (
  <>
    {children}
    <div
      data-tauri-drag-region=""
      className="fixed inset-0 z-[2147483647] hidden box-border cursor-move border-2 border-[#83e69c] bg-black/[8%] [[data-h2h-edit-layout]_&]:block"
    >
      <span className="pointer-events-none absolute top-0 left-0 bg-[#83e69c] px-2 py-1 text-[#101610] [font:700_14px_system-ui]">
        {title}
      </span>
    </div>
  </>
);
