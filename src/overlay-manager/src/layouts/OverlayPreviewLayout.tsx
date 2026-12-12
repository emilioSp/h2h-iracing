// Arranges the selected overlay's title, controls and preview in the right column.
import { OverlayPreview } from '#overlay-manager/components/OverlayPreview.tsx';
import { ToggleSwitch } from '#overlay-manager/components/ToggleSwitch.tsx';

export type Appearance = { scale: number; opacity: number };

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

const PercentageSlider = ({ label, value, min, max, disabled, onChange }: SliderProps) => {
  const percent = Math.round(value * 100);

  return (
    <label className="col-span-full grid grid-cols-subgrid items-center">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={percent}
        aria-valuetext={`${percent}%`}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber / 100)}
        className="w-full min-w-0 accent-accent"
      />
      <span aria-hidden="true" className="w-12 text-right tabular-nums">
        {percent}%
      </span>
    </label>
  );
};

type Props = {
  title: string;
  preview: string;
  enabled: boolean;
  disabled: boolean;
  editable: boolean;
  appearance: Appearance;
  scaleRange: [number, number];
  onAppearanceChange: (appearance: Appearance) => void;
  onEnabledChange: (enabled: boolean) => void;
};

export const OverlayPreviewLayout = ({
  title,
  preview,
  enabled,
  disabled,
  editable,
  appearance: { scale, opacity },
  scaleRange: [minScale, maxScale],
  onAppearanceChange,
  onEnabledChange,
}: Props) => (
  <section aria-labelledby="overlay-title" className="p-3.5">
    <div className="grid grid-cols-[1fr_auto] items-center gap-2 bg-selected px-3 py-2">
      <h2 id="overlay-title" className="text-xl font-bold">
        {title}
      </h2>
      <ToggleSwitch
        label="Enabled"
        checked={enabled}
        disabled={disabled}
        onChange={onEnabledChange}
      />
    </div>
    <div
      inert={!editable}
      aria-hidden={!editable}
      className="grid grid-rows-[1fr] inert:grid-rows-[0fr] inert:opacity-0 motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200"
    >
      <div className="overflow-hidden">
        <div className="my-3 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 px-3 text-sm">
          <PercentageSlider
            label="Scale"
            value={scale}
            min={minScale}
            max={maxScale}
            disabled={disabled}
            onChange={(scale) => onAppearanceChange({ scale, opacity })}
          />
          <PercentageSlider
            label="Background opacity"
            value={opacity}
            min={0}
            max={100}
            disabled={disabled}
            onChange={(opacity) => onAppearanceChange({ scale, opacity })}
          />
        </div>
      </div>
    </div>
    <OverlayPreview title={title} src={preview} />
  </section>
);
