// Sends dashboard updates to subscribed SSE clients while polling iRacing.
import { dashboardType, type DashboardType } from '#common/constants/dashboard-type.ts';
import { config } from '#config';
import { computeCarTelemetry } from '#dashboard/car-telemetry.dashboard.ts';
import { computeFuel } from '#dashboard/fuel.dashboard.ts';
import { computeHead2Head } from '#dashboard/head2head.dashboard.ts';
import { computeSpotter } from '#dashboard/spotter.dashboard.ts';
import { computeTraffic } from '#dashboard/traffic.dashboard.ts';
import { computeWeather } from '#dashboard/weather.dashboard.ts';
import telemetryTick, { telemetryStatus } from '#server/tick.ts';

const dashboardComputations = {
  [dashboardType.H2H]: computeHead2Head,
  [dashboardType.WEATHER]: computeWeather,
  [dashboardType.CAR]: computeCarTelemetry,
  [dashboardType.FUEL]: computeFuel,
  [dashboardType.SPOTTER]: computeSpotter,
  [dashboardType.TRAFFIC]: computeTraffic,
};

export type SSEClient = {
  write: (event: DashboardType, data: string) => Promise<void>;
  close: () => void;
};

type AddClientInput = {
  dashboards: ReadonlySet<DashboardType>;
  client: SSEClient;
};

type BroadcastDashboardInput = {
  event: DashboardType;
  isTelemetryAvailable: boolean;
};

class Broadcaster {
  private readonly clients = new Map<SSEClient, ReadonlySet<DashboardType>>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private polling = false;

  private broadcastDashboard = async ({
    event,
    isTelemetryAvailable,
  }: BroadcastDashboardInput): Promise<void> => {
    const subscribers = [...this.clients].filter(([, dashboards]) => dashboards.has(event));

    if (subscribers.length === 0) return;

    const data = isTelemetryAvailable ? await dashboardComputations[event]() : null;
    const json = JSON.stringify({ data });

    await Promise.all(
      subscribers.map(async ([client]) => {
        if (!this.clients.has(client)) return;

        try {
          await client.write(event, json);
        } catch {
          this.removeClient(client);
          client.close();
        }
      }),
    );
  };

  private broadcast = async (): Promise<void> => {
    this.timer = null;
    this.polling = true;

    try {
      const status = await telemetryTick.tick();

      if (status === telemetryStatus.DISCONNECTED) {
        this.stopBroadcasting();

        return;
      }

      await Promise.all(
        Object.values(dashboardType).map((event) =>
          this.broadcastDashboard({
            event,
            isTelemetryAvailable: status === telemetryStatus.AVAILABLE,
          }),
        ),
      );

      if (this.clients.size === 0) telemetryTick.resetInMemoryStorage();
    } finally {
      this.polling = false;
      this.scheduleBroadcast();
    }
  };

  private scheduleBroadcast = () => {
    if (this.clients.size === 0 || this.polling || this.timer !== null) return;

    this.timer = setTimeout(this.broadcast, config.POLL_INTERVAL_MS);
  };

  stopBroadcasting = () => {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    telemetryTick.resetInMemoryStorage();

    for (const client of this.clients.keys()) client.close();
    this.clients.clear();
  };

  addClient = ({ dashboards, client }: AddClientInput) => {
    this.clients.set(client, dashboards);
    this.scheduleBroadcast();
  };

  removeClient = (client: SSEClient) => {
    if (this.clients.delete(client) && this.clients.size === 0 && !this.polling) {
      this.stopBroadcasting();
    }
  };
}

export default new Broadcaster();
