// Assembles the HTTP app for the local server and request-level tests.
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { sseRouter } from '#router/sse.router.ts';

export const app = new Hono();

// The Vite dev manager and the packaged Windows and macOS managers have different origins.
app.use(
  '/sse',
  cors({
    origin: ['http://127.0.0.1:4176', 'http://tauri.localhost', 'tauri://localhost'],
    allowMethods: ['GET'],
  }),
);

app.get('/sse', sseRouter);

app.get('/h2h', serveStatic({ path: './dist/h2h-dashboard/index.html' }));

app.get('/car', serveStatic({ path: './dist/car-dashboard/index.html' }));

app.get('/fuel', serveStatic({ path: './dist/fuel-dashboard/index.html' }));

app.get('/spotter', serveStatic({ path: './dist/spotter-dashboard/index.html' }));

app.get('/traffic', serveStatic({ path: './dist/traffic-dashboard/index.html' }));

app.use('/*', serveStatic({ root: './dist' }));
