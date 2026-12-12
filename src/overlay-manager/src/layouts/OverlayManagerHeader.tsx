// Shows the overlay manager title, the global hide switch and the layout action.
import { ToggleSwitch } from '#overlay-manager/components/ToggleSwitch.tsx';

import logo from '../../../../site/assets/h2h-logo-square.svg';

type Props = {
  hidden: boolean;
  editing: boolean;
  hiddenDisabled: boolean;
  layoutDisabled: boolean;
  onHiddenChange: (hidden: boolean) => void;
  onLayoutAction: () => void;
};

export const OverlayManagerHeader = ({
  hidden,
  editing,
  hiddenDisabled,
  layoutDisabled,
  onHiddenChange,
  onLayoutAction,
}: Props) => (
  <header className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-4 border-b border-rule px-3.5 py-2">
    <img className="w-11" src={logo} alt="H2H logo" />
    <h1 className="text-[21px] font-bold">H2H iRacing Overlays</h1>
    <ToggleSwitch
      label="Hide overlays"
      hint={
        <span
          aria-hidden="true"
          className="flex items-center gap-1 text-xs text-neutral-400 group-has-[:disabled]:opacity-50"
        >
          <kbd className="border border-rule bg-control px-1 py-0.5 font-sans font-semibold">
            Ctrl
          </kbd>
          +
          <kbd className="border border-rule bg-control px-1 py-0.5 font-sans font-semibold">
            Space
          </kbd>
        </span>
      }
      checked={hidden}
      disabled={hiddenDisabled}
      onChange={onHiddenChange}
    />
    <button
      type="button"
      className="grid cursor-pointer border border-rule bg-control px-3.5 py-2 font-semibold motion-safe:transition-colors motion-safe:duration-200 aria-pressed:border-accent aria-pressed:text-accent disabled:cursor-default disabled:opacity-50"
      aria-pressed={editing}
      disabled={layoutDisabled}
      onClick={onLayoutAction}
    >
      <span
        aria-hidden={editing}
        className="col-start-1 row-start-1 aria-hidden:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
      >
        Edit Layout
      </span>
      <span
        aria-hidden={!editing}
        className="col-start-1 row-start-1 aria-hidden:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
      >
        Save Layout
      </span>
    </button>
  </header>
);
