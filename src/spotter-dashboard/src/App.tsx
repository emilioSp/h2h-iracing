// Renders the spotter overlay when its dashboard page is open.

import { useDashboardData } from '#common/hooks/useDashboardData.ts';
import { WelcomePage800x200 } from '#common/WelcomePage800x200.tsx';
import type { Spotter, SpotterSide } from '#schema/spotter.schema.ts';

import '#spotter-dashboard/styles.css';

type BarProps = {
  side: SpotterSide | null;
  isThreeWide: boolean;
};

const segmentOf = ({ side, isThreeWide }: BarProps) => {
  if (isThreeWide) return { bottomPct: 0, heightPct: 100 };

  if (!side) return { bottomPct: 0, heightPct: 0 };

  return {
    bottomPct: side.overlapStartPct,
    heightPct: side.overlapEndPct - side.overlapStartPct,
  };
};

const Bar = ({ side, isThreeWide }: BarProps) => {
  const { bottomPct, heightPct } = segmentOf({ side, isThreeWide });

  return (
    <div className="relative w-full h-full rounded-full bg-black/80 border border-white/10">
      {heightPct > 0 && (
        <div
          className={`absolute inset-x-0 rounded-full ${
            isThreeWide ? 'animate-three-wide' : 'bg-yellow'
          }`}
          style={{ bottom: `${bottomPct}%`, height: `${heightPct}%` }}
        />
      )}
    </div>
  );
};

export const App = () => {
  const { data: spotter, showWelcome } = useDashboardData<Spotter>('spotter');

  if (!spotter) return showWelcome ? <WelcomePage800x200 subtitle="Spotter" /> : null;

  if (!spotter.left && !spotter.right && !spotter.isThreeWide) return null;

  return (
    <div className="grid grid-cols-[24px_1fr_24px] h-full px-6 py-4">
      <Bar side={spotter.left} isThreeWide={spotter.isThreeWide} />
      <div />
      <Bar side={spotter.right} isThreeWide={spotter.isThreeWide} />
    </div>
  );
};
