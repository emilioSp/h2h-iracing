// Defines dashboard identifiers when routers and broadcasting select an overlay.
export const dashboardType = {
  H2H: 'h2h',
  WEATHER: 'weather',
  CAR: 'car',
  FUEL: 'fuel',
  SPOTTER: 'spotter',
  TRAFFIC: 'traffic',
} as const;

export type DashboardType = (typeof dashboardType)[keyof typeof dashboardType];
