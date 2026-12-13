// Records reference laps when race telemetry advances, keeping track-specific sampling state.
import driverRepository from '#repository/driver.repository.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';
import type { ReferenceLap } from '#repository/reference-lap.repository.ts';
import referenceLapRepository from '#repository/reference-lap.repository.ts';
import { referenceSegmentIndex } from '#server/utils/reference-segment-index.ts';

const REF_POINTS_DISTANCE_METERS = 10;

const COVERAGE_THRESHOLD = 0.6;

type CollectLapDataInput = {
  carIdx: number;
  trackPct: number;
  sessionTime: number;
  isOnPitRoad: boolean;
};

export class ReferenceLapService {
  getMinPointsForValidLap = (): number =>
    Math.floor((1 / this.getReferenceInterval()) * COVERAGE_THRESHOLD);

  private referenceInterval = 0;
  private sampleSlotsPerLap = 0;

  getReferenceInterval = (): number => this.referenceInterval;

  initReferenceInterval = (trackLengthMeters: number): void => {
    this.sampleSlotsPerLap =
      trackLengthMeters > 0 ? Math.ceil(trackLengthMeters / REF_POINTS_DISTANCE_METERS) : 0;
    this.referenceInterval =
      trackLengthMeters > 0 ? REF_POINTS_DISTANCE_METERS / trackLengthMeters : 0;
  };

  private isLapValid = (lap: ReferenceLap) => {
    const lapTime = lap.finishTime - lap.startTime;

    return lap.sampleCount >= this.getMinPointsForValidLap() && lapTime > 0 && !lap.isOnPitRoad;
  };

  private createReferenceLap = ({
    carIdx,
    trackPct,
    sessionTime,
    isOnPitRoad,
  }: CollectLapDataInput): ReferenceLap => {
    const lap = {
      startTime: sessionTime,
      finishTime: -1,
      trackPositions: new Float64Array(this.sampleSlotsPerLap).fill(NaN),
      elapsedTimes: new Float64Array(this.sampleSlotsPerLap).fill(NaN),
      sampleCount: 0,
      lastTrackedPct: trackPct,
      isOnPitRoad,
    };

    referenceLapRepository.setActiveRefLap({ carIdx, lap });

    return lap;
  };

  private collectLapData = (input: CollectLapDataInput): void => {
    const { carIdx, trackPct, sessionTime, isOnPitRoad } = input;
    const activeLap = referenceLapRepository.getActiveRefLap(carIdx);
    const crossedFinishLine = activeLap && activeLap.lastTrackedPct > 0.95 && trackPct < 0.05;

    if (crossedFinishLine) {
      activeLap.finishTime = sessionTime;

      if (this.isLapValid(activeLap)) {
        referenceLapRepository.addRecentLap({ carIdx, lap: activeLap });
      }
    }

    const lap = !activeLap || crossedFinishLine ? this.createReferenceLap(input) : activeLap;
    const index = referenceSegmentIndex({ trackPct, referenceInterval: this.referenceInterval });

    if (Number.isNaN(lap.trackPositions[index])) lap.sampleCount++;
    lap.trackPositions[index] = trackPct;
    lap.elapsedTimes[index] = sessionTime - lap.startTime;
    lap.lastTrackedPct = trackPct;
    lap.isOnPitRoad = isOnPitRoad;
  };

  updateReferenceLaps = async (): Promise<void> => {
    const lapDistPct = await irsdkRepository.getLapDistPct();
    const sessionTime = await irsdkRepository.getSessionTime();
    const onPitRoad = await irsdkRepository.getOnPitRoad();
    const carIdxs = await driverRepository.getCarsIdx();

    for (const carIdx of carIdxs) {
      if ((lapDistPct[carIdx] ?? -1) < 0) continue;
      this.collectLapData({
        carIdx,
        trackPct: lapDistPct[carIdx],
        sessionTime,
        isOnPitRoad: onPitRoad[carIdx],
      });
    }
  };
}

export default new ReferenceLapService();
