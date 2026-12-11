// Assembles the HTTP app for the local server and request-level tests.
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

import { sseRouter } from '#router/sse.router.ts';

export const app = new Hono();

app.get('/sse', sseRouter);

app.get('/h2h', serveStatic({ path: './dist/h2h-dashboard/index.html' }));

app.get('/car', serveStatic({ path: './dist/car-dashboard/index.html' }));

app.get('/fuel', serveStatic({ path: './dist/fuel-dashboard/index.html' }));

app.get('/spotter', serveStatic({ path: './dist/spotter-dashboard/index.html' }));

app.get('/traffic', serveStatic({ path: './dist/traffic-dashboard/index.html' }));

app.use('/*', serveStatic({ root: './dist' }));
