// Displays the static screenshot for the selected overlay.
type Props = {
  title: string;
  src: string;
};

export const OverlayPreview = ({ title, src }: Props) => (
  <img className="w-full border border-rule bg-control" src={src} alt={`${title} preview`} />
);
