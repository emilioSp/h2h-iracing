// Renders the car overlay when its dashboard page is open.
import { Banana, Gauge, ShieldCog, Snail } from 'lucide-react';

import { useDashboardData } from '#common/hooks/useDashboardData.ts';
import { WelcomePage800x480 } from '#common/WelcomePage800x480.tsx';
import type { CarTelemetry } from '#schema/car-telemetry.schema.ts';

import '#car-dashboard/styles.css';

const unavailable = 'N/A';

const formatPitLimiter = (active: boolean | null): string => {
  if (active === null) return unavailable;

  return active ? 'ON' : 'OFF';
};

type CellColor = 'red' | 'blue' | 'yellow';

type MetricCellProps = {
  label: string;
  value: string;
  icon: React.ReactNode;
  color?: CellColor;
  activeBg?: boolean;
  blink?: boolean;
};

const borderColorClass: Record<CellColor, string> = {
  red: 'border-red',
  blue: 'border-blue',
  yellow: 'border-yellow',
};

const bgColorClass: Record<CellColor, string> = {
  red: 'bg-[rgba(255,23,68,0.20)]',
  blue: 'bg-[rgba(68,138,255,0.25)]',
  yellow: 'bg-[rgba(250,204,21,0.20)]',
};

const textColorClass: Record<CellColor, string> = {
  red: 'text-red',
  blue: 'text-blue',
  yellow: 'text-yellow',
};

const MetricCell = ({
  label,
  value,
  icon,
  color,
  activeBg = false,
  blink = false,
}: MetricCellProps) => (
  <div
    className={`grid place-items-center p-6 border border-border ${
      activeBg && color
        ? `${borderColorClass[color]} ${bgColorClass[color]} ${blink ? 'animate-pulse [animation-duration:0.8s]' : ''}`
        : 'bg-bg'
    }`}
  >
    <div className="flex items-center gap-3">
      <div className={color ? textColorClass[color] : 'text-white'}>{icon}</div>
      <span
        className={`text-4xl font-mono font-bold uppercase tracking-[4px] ${color ? textColorClass[color] : 'text-white'}`}
      >
        {label}
      </span>
    </div>
    <span
      className={`text-5xl font-mono font-black ${color ? textColorClass[color] : 'text-white'}`}
    >
      {value}
    </span>
  </div>
);

export const App = () => {
  const { data: car, showWelcome } = useDashboardData<CarTelemetry>('car');

  if (!car) return showWelcome ? <WelcomePage800x480 subtitle="Car Telemetry" /> : null;

  const pitLimiter = car.isPitSpeedLimiterActive;

  return (
    <div className="grid grid-cols-2 grid-rows-2 h-full bg-bg text-white font-mono">
      <MetricCell
        label="ABS"
        value={String(car.abs ?? unavailable)}
        icon={<ShieldCog size={56} />}
        color="red"
        activeBg={car.isAbsActive === true}
      />
      <MetricCell
        label="TC"
        value={String(car.tc ?? unavailable)}
        icon={<Banana size={56} />}
        color="blue"
      />
      <MetricCell
        label="BB"
        value={car.brakeBias === null ? unavailable : `${car.brakeBias.toFixed(1)}%`}
        icon={<Gauge size={56} />}
      />
      <MetricCell
        label="PIT"
        value={formatPitLimiter(pitLimiter)}
        icon={<Snail size={56} />}
        color="yellow"
        activeBg={pitLimiter === true}
        blink={pitLimiter === true}
      />
    </div>
  );
};
