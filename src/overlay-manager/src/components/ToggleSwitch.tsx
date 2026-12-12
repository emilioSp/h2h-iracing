// Renders a labelled on/off switch shared by the manager header and overlay controls.
import type { ReactNode } from 'react';

type Props = {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
};

export const ToggleSwitch = ({ label, hint, checked, disabled, onChange }: Props) => (
  <label className="group inline-grid cursor-pointer grid-flow-col items-center gap-2">
    {label}
    {hint}
    <input
      type="checkbox"
      role="switch"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.currentTarget.checked)}
      className="h-5 w-9 cursor-pointer appearance-none rounded-full border border-neutral-500 bg-neutral-700 motion-safe:transition-colors motion-safe:duration-200 before:m-[3px] before:block before:size-3 before:rounded-full before:bg-neutral-100 before:content-[''] motion-safe:before:transition-[translate,background-color] motion-safe:before:duration-200 checked:border-enabled checked:bg-enabled checked:before:translate-x-4 checked:before:bg-sheet"
    />
  </label>
);
