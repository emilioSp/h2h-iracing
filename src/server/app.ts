// Assembles the HTTP app for the local server and request-level tests.
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { sseRouter } from '#router/sse.router.ts';

export const app = new Hono();

// The bundled Windows and macOS managers have different origins.
app.use(
  '/sse',
  cors({
    origin: ['http://tauri.localhost', 'tauri://localhost'],
    allowMethods: ['GET'],
  }),
);

app.get('/sse', sseRouter);

app.use('*', serveStatic({ root: './dist/desktop' }));
