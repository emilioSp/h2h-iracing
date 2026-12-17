// Renders the traffic overlay when its dashboard page is open.

import { TRAFFIC_WINDOW_SECONDS } from '#common/constants/traffic.ts';
import { useDashboardData } from '#common/hooks/useDashboardData.ts';
import { WelcomePage500x200 } from '#common/WelcomePage500x200.tsx';
import type { Traffic, TrafficCar } from '#schema/traffic.schema.ts';
import { licenseColor } from '#traffic-dashboard/utils/license-color.ts';

import '#traffic-dashboard/styles.css';

const OVERLAY_HEIGHT = 200;

const ROW_HEIGHT = 28;

const topOf = (gapSeconds: number): number =>
  (gapSeconds / TRAFFIC_WINDOW_SECONDS) * (OVERLAY_HEIGHT - ROW_HEIGHT);

type LicenseBadgeProps = { car: TrafficCar };

const LicenseBadge = ({ car }: LicenseBadgeProps) => {
  const color = licenseColor(car.license);

  return (
    <span
      className="grid grid-flow-col items-center gap-1.5 justify-self-end rounded-full border px-2 text-xs"
      style={{ borderColor: color, backgroundColor: `${color}26` }}
    >
      <span className="font-bold" style={{ color }}>
        {car.license}
      </span>
      <span className="text-white/70">{car.iRating}</span>
    </span>
  );
};

type RowProps = {
  car: TrafficCar;
  zIndex: number;
};

const Row = ({ car, zIndex }: RowProps) => (
  <div
    className="absolute inset-x-3 grid h-7 grid-cols-[1.5rem_3.5rem_1fr_auto_2.75rem] items-center gap-2 rounded-full bg-black/85 px-3 font-mono text-sm text-white transition-[top] duration-300 ease-out"
    style={{ top: `${topOf(car.gapSeconds)}px`, zIndex }}
  >
    <span className="text-dim">{car.classPosition ?? '-'}</span>
    <span className="truncate font-bold text-yellow">
      {car.className.trim().split(/\s+/).at(-1)}
    </span>
    <span className="truncate">{car.driverName}</span>
    <LicenseBadge car={car} />
    <span className="text-right font-bold">{car.gapSeconds.toFixed(1)}</span>
  </div>
);

export const App = () => {
  const { data: traffic, showWelcome } = useDashboardData<Traffic>('traffic');

  if (!traffic) return showWelcome ? <WelcomePage500x200 subtitle="Traffic" /> : null;

  if (traffic.cars.length === 0) return null;

  return (
    <div className="relative h-full">
      {/* Cars arrive sorted nearest first, so the nearest row stacks on top. */}
      {traffic.cars.map((car, index) => (
        <Row key={car.carIdx} car={car} zIndex={traffic.cars.length - index} />
      ))}
    </div>
  );
};
