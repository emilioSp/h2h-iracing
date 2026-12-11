// Starts the local HTTP server and dashboard routes when launching the application.
import { serve } from '@hono/node-server';

import { dataMode } from '#common/constants/data-mode.ts';
import { config } from '#config';
import irsdkRepository from '#repository/irsdk.repository.ts';
import { app } from '#server/app.ts';
import broadcaster from '#server/broadcaster.ts';

const server = serve({ fetch: app.fetch, port: config.PORT, hostname: '127.0.0.1' }, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);

  console.log('Dashboards:');
  console.table({
    'Head to Head': { URL: `http://localhost:${info.port}/h2h-dashboard` },
    'Car Telemetry': { URL: `http://localhost:${info.port}/car-dashboard` },
    Weather: { URL: `http://localhost:${info.port}/weather-dashboard` },
    'Fuel Calculator': {
      URL: `http://localhost:${info.port}/fuel-dashboard`,
    },
    Spotter: { URL: `http://localhost:${info.port}/spotter-dashboard` },
    Traffic: { URL: `http://localhost:${info.port}/traffic-dashboard` },
  });

  console.log(`Mode: ${config.DATA_MODE} | Poll: ${config.POLL_INTERVAL_MS}ms`);

  if (config.DATA_MODE === dataMode.LIVE) {
    console.log('Do NOT close this window...');
  }
});

const cleanShutdown = async () => {
  broadcaster.stopBroadcasting();
  await irsdkRepository.shutdown();
  server.close();
  console.log('\nShutdown complete');
  process.exit(0);
};

process.on('SIGINT', cleanShutdown);

process.on('SIGTERM', cleanShutdown);
