// Arranges the selected overlay's title, controls and preview in the right column.
import { OverlayPreview } from '#overlay-manager/components/OverlayPreview.tsx';
import { ToggleSwitch } from '#overlay-manager/components/ToggleSwitch.tsx';

type Props = {
  title: string;
  preview: string;
  enabled: boolean;
  disabled: boolean;
  editable: boolean;
  scale: number;
  scaleRange: [number, number];
  onScaleChange: (scale: number) => void;
  onEnabledChange: (enabled: boolean) => void;
};

export const OverlayPreviewLayout = ({
  title,
  preview,
  enabled,
  disabled,
  editable,
  scale,
  scaleRange: [minScale, maxScale],
  onScaleChange,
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
        <label className="my-3 grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3 text-sm">
          <span>Scale</span>
          <input
            type="range"
            min={minScale}
            max={maxScale}
            step={1}
            value={Math.round(scale * 100)}
            aria-valuetext={`${Math.round(scale * 100)}%`}
            disabled={disabled}
            onChange={(event) => onScaleChange(event.currentTarget.valueAsNumber / 100)}
            className="w-full accent-accent"
          />
          <span aria-hidden="true" className="w-12 text-right tabular-nums">
            {Math.round(scale * 100)}%
          </span>
        </label>
      </div>
    </div>
    <OverlayPreview title={title} src={preview} />
  </section>
);
