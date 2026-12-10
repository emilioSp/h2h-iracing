// Shows one overlay's activation state and lets the user select its details.
type Props = {
  title: string;
  selected: boolean;
  enabled: boolean;
  onSelect: () => void;
};

export const OverlaySelector = ({ title, selected, enabled, onSelect }: Props) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onSelect}
    className="grid min-h-12 w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-1 border-b border-rule px-3.5 text-left font-mono text-[15px] font-bold aria-pressed:bg-selected aria-pressed:shadow-[inset_3px_0_var(--color-accent)]"
  >
    <span>{title}</span>
    <span className="text-xs font-normal text-neutral-300">{enabled ? 'On' : 'Off'}</span>
  </button>
);
