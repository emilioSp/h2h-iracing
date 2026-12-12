// Displays the static screenshot for the selected overlay.
type Props = {
  title: string;
  src: string;
};

export const OverlayPreview = ({ title, src }: Props) => (
  <img
    key={src}
    className="w-full border border-rule bg-control motion-safe:animate-preview-in"
    src={src}
    alt={`${title} preview`}
  />
);
