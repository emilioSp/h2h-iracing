// Validates the dashboard IDs requested by an SSE client.
import { z } from 'zod/v4';

import { dashboardType } from '#common/constants/dashboard-type.ts';

export const dashboardSelectionSchema = z
  .array(z.enum(dashboardType, { error: 'Invalid dashboard ID' }))
  .min(1, 'At least one dashboard is required');
