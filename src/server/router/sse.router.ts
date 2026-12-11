// Opens one named SSE stream for a validated dashboard selection.
import type { Context } from 'hono';
import { streamSSE } from 'hono/streaming';

import broadcaster, { type SSEClient } from '#server/broadcaster.ts';
import { dashboardSelectionSchema } from '#server/schema/dashboard-selection.schema.ts';

export const sseRouter = (c: Context) => {
  const selection = dashboardSelectionSchema.safeParse(c.req.queries('dashboard') ?? []);

  if (!selection.success) {
    return c.json(
      {
        error: {
          code: 'INVALID_DASHBOARD_SELECTION',
          message: selection.error.issues[0]?.message ?? 'Invalid dashboard selection',
        },
      },
      400,
    );
  }

  return streamSSE(c, async (stream) => {
    const { promise, resolve: close } = Promise.withResolvers<void>();

    const client: SSEClient = {
      write: (event, data) => stream.writeSSE({ event, data }),
      close,
    };

    stream.onAbort(close);
    broadcaster.addClient({ dashboards: new Set(selection.data), client });
    // Keep the stream open until the client disconnects or the broadcaster calls close().
    await promise;
    broadcaster.removeClient(client);
  });
};
