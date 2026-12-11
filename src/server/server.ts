// Starts the local telemetry server when launching the application.
import { serve } from '@hono/node-server';

import { dataMode } from '#common/constants/data-mode.ts';
import { config } from '#config';
import irsdkRepository from '#repository/irsdk.repository.ts';
import { app } from '#server/app.ts';
import broadcaster from '#server/broadcaster.ts';

const server = serve({ fetch: app.fetch, port: config.PORT, hostname: '127.0.0.1' }, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);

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
