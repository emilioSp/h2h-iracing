// Renders the h2h overlay when its dashboard page is open.

import { useDashboardData } from '#common/hooks/useDashboardData.ts';
import { WelcomePage800x480 } from '#common/WelcomePage800x480.tsx';
import { CarCard } from '#h2h-dashboard/CarCard.tsx';
import { carVariant } from '#h2h-dashboard/constants/car-variant.ts';
import type { Head2Head } from '#schema/head2head.schema.ts';

import '#h2h-dashboard/styles.css';

export const App = () => {
  const { data: h2h, showWelcome } = useDashboardData<Head2Head>('h2h');

  if (!h2h) return showWelcome ? <WelcomePage800x480 subtitle="Head to Head" /> : null;

  return (
    <div className="grid grid-rows-[120px_240px_120px] h-full bg-bg text-white">
      {/* Ahead */}
      <div className="bg-card">
        {h2h.ahead ? (
          <CarCard car={h2h.ahead} variant={carVariant.AHEAD} />
        ) : (
          <div className="grid place-items-center h-full font-mono text-3xl text-dim uppercase tracking-[4px]">
            Race leader
          </div>
        )}
      </div>

      {/* Player */}
      <div className="border-y border-border-player bg-player-bg">
        <CarCard
          car={h2h.player}
          variant={carVariant.PLAYER}
          gapAhead={h2h.gapAhead}
          deltaAhead={h2h.deltaAhead}
          gapBehind={h2h.gapBehind}
          deltaBehind={h2h.deltaBehind}
        />
      </div>

      {/* Behind */}
      <div className="bg-card">
        {h2h.behind ? (
          <CarCard car={h2h.behind} variant={carVariant.BEHIND} />
        ) : (
          <div className="grid place-items-center h-full font-mono text-3xl text-dim uppercase tracking-[4px]">
            Last place
          </div>
        )}
      </div>
    </div>
  );
};
