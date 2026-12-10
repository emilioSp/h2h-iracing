// Defines the car-telemetry payload contract when validating or typing dashboard data.
import { z } from 'zod/v4';

export const carTelemetrySchema = z.object({
  abs: z.number().nullable(),
  tc: z.number().nullable(),
  isAbsActive: z.boolean().nullable(),
  brakeBias: z.number().nullable(),
  isPitSpeedLimiterActive: z.boolean().nullable(),
});

export type CarTelemetry = z.infer<typeof carTelemetrySchema>;
