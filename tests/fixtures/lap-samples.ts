// Builds sparse reference samples when tests seed laps without replaying telemetry.
type LapSamplesInput = {
  sampleSlotsPerLap: number;
  readings: [segment: number, position: number, seconds: number][];
};

export const lapSamples = ({ sampleSlotsPerLap, readings }: LapSamplesInput) => {
  const trackPositions = new Float64Array(sampleSlotsPerLap).fill(NaN);
  const elapsedTimes = new Float64Array(sampleSlotsPerLap).fill(NaN);
  for (const [segment, position, seconds] of readings) {
    trackPositions[segment] = position;
    elapsedTimes[segment] = seconds;
  }
  return { trackPositions, elapsedTimes, sampleCount: readings.length };
};
