// Assembles the HTTP app for the local server and request-level tests.
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { sseRouter } from '#router/sse.router.ts';

export const app = new Hono();

const managerOrigins = ['http://tauri.localhost', 'tauri://localhost'];

if (process.env.NODE_ENV === 'development') {
  const viteOrigin = 'http://127.0.0.1:5173';
  managerOrigins.push(viteOrigin);

  // Keep the manager's OBS URLs working without a prior build.
  for (const id of Object.values(dashboardType)) {
    app.get(`/${id}-dashboard/`, (context) => {
      const { pathname, search } = new URL(context.req.url);

      return context.redirect(viteOrigin + pathname + search);
    });
  }
}

app.use(
  '/sse',
  cors({
    origin: managerOrigins,
    allowMethods: ['GET'],
  }),
);

app.get('/sse', sseRouter);

app.use('*', serveStatic({ root: './dist/desktop' }));
