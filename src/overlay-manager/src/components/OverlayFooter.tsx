// Keeps the selected overlay URL available while the manager content scrolls.
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

type Props = { url: string };

export const OverlayFooter = ({ url }: Props) => {
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!feedback) return;

    const timer = window.setTimeout(() => setFeedback(''), 2000);

    return () => window.clearTimeout(timer);
  }, [feedback]);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback('Copied');
    } catch {
      setFeedback('Copy manually');
    }
  };

  return (
    <footer className="row-start-5 grid grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-rule bg-control px-3.5 py-2 text-sm">
      <span className="font-semibold">OBS / SimHub</span>
      <span className="wrap-anywhere text-neutral-300 select-text">{url}</span>
      <button
        type="button"
        aria-label="Copy URL"
        title="Copy URL"
        onClick={copyUrl}
        className="grid cursor-pointer grid-flow-col items-center gap-2 p-1 hover:text-accent"
      >
        <span aria-live="polite">{feedback}</span>
        {feedback === 'Copied' ? <Check size={18} className="text-enabled" /> : <Copy size={18} />}
      </button>
    </footer>
  );
};
