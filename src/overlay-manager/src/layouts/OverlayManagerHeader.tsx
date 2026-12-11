// Shows the overlay manager title and layout action.
import logo from '../../../../site/assets/h2h-logo-square.svg';

type Props = {
  editing: boolean;
  disabled: boolean;
  onLayoutAction: () => void;
};

export const OverlayManagerHeader = ({ editing, disabled, onLayoutAction }: Props) => (
  <header className="grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-rule px-3.5 py-2">
    <img className="w-11" src={logo} alt="H2H logo" />
    <h1 className="text-[21px] font-bold">H2H iRacing Overlay</h1>
    <button
      type="button"
      className="cursor-pointer border border-rule bg-control px-3.5 py-2 font-semibold aria-pressed:border-accent aria-pressed:text-accent disabled:cursor-default disabled:opacity-50"
      aria-pressed={editing}
      disabled={disabled}
      onClick={onLayoutAction}
    >
      {editing ? 'Save Layout' : 'Edit Layout'}
    </button>
  </header>
);
