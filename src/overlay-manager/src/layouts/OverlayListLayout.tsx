// Places the overlay selectors in the timing sheet's left column.
import type { ReactNode } from 'react';

type Props = { children: ReactNode };

export const OverlayListLayout = ({ children }: Props) => (
  <aside aria-label="Overlay selection" className="border-r border-rule p-3.5">
    <p className="mx-3 mb-3.5 text-xs tracking-[0.13em] text-neutral-400 uppercase">Overlays</p>
    {children}
  </aside>
);
