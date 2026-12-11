// Arranges the selected overlay's title, controls and preview in the right column.
import { OverlayPreview } from '#overlay-manager/components/OverlayPreview.tsx';

type Props = {
  title: string;
  preview: string;
  url: string | null;
  enabled: boolean;
  disabled: boolean;
  scale: number | undefined;
  scaleRange: [number, number];
  onScaleChange: (scale: number) => void;
  onEnabledChange: (enabled: boolean) => void;
};

export const OverlayPreviewLayout = ({
  title,
  preview,
  url,
  enabled,
  disabled,
  scale,
  scaleRange: [minScale, maxScale],
  onScaleChange,
  onEnabledChange,
}: Props) => (
  <section aria-labelledby="overlay-title" className="p-3.5">
    <div className="grid grid-cols-[1fr_auto] items-center gap-2 bg-selected px-3 py-2">
      <h2 id="overlay-title" className="font-mono text-xl font-bold">
        {title}
      </h2>
      <label className="inline-grid cursor-pointer grid-flow-col items-center gap-2">
        Enabled
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          disabled={disabled}
          onChange={(event) => onEnabledChange(event.currentTarget.checked)}
          className="h-5 w-9 cursor-pointer appearance-none rounded-full border border-neutral-500 bg-neutral-700 before:m-[3px] before:block before:size-3 before:rounded-full before:bg-neutral-100 before:content-[''] checked:border-enabled checked:bg-enabled checked:before:translate-x-4 checked:before:bg-sheet"
        />
      </label>
    </div>
    {scale !== undefined && (
      <label className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3 text-sm">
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
        <span aria-hidden="true" className="w-10 text-right font-mono">
          {Math.round(scale * 100)}%
        </span>
      </label>
    )}
    <OverlayPreview title={title} src={preview} />
    {url && <p className="mt-2 text-sm wrap-anywhere select-text">{url}</p>}
  </section>
);
