// Computes the traffic payload for callers that have checked the repository connection.
import { sessionType } from '#common/constants/session-type.ts';
import driverRepository from '#repository/driver.repository.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';
import referenceLapRepository from '#repository/reference-lap.repository.ts';
import type { Traffic } from '#schema/traffic.schema.ts';
import referenceLapService from '#service/reference-lap.service.ts';
import { findTrafficBehind } from '#service/traffic.service.ts';

const NO_TRAFFIC: Traffic = { cars: [] };

export const computeTraffic = async (): Promise<Traffic> => {
  const session = await irsdkRepository.getCurrentSessionInfo();

  if (session?.SessionType === sessionType.LONE_QUALIFY) return NO_TRAFFIC;

  const playerCarIdx = await irsdkRepository.getPlayerCarIdx();

  const onPitRoad = await irsdkRepository.getOnPitRoad();

  if (onPitRoad[playerCarIdx]) return NO_TRAFFIC;

  const player = driverRepository.getDriverInfo(playerCarIdx);

  if (!player) return NO_TRAFFIC;

  const drivers = (await driverRepository.getCarsIdx())
    .map(driverRepository.getDriverInfo)
    .filter((driver) => driver !== null);

  return {
    cars: findTrafficBehind({
      playerCarIdx,
      playerClassRelSpeed: player.classRelSpeed,
      classPositions: await irsdkRepository.getClassPositions(),
      drivers,
      lapDistPct: await irsdkRepository.getLapDistPct(),
      lapsCompleted: await irsdkRepository.getLapsCompleted(),
      onPitRoad,
      referenceLaps: new Map(
        drivers.flatMap(({ carIdx }) => {
          const lap = referenceLapRepository.getRefLap(carIdx);

          return lap ? [[carIdx, lap] as const] : [];
        }),
      ),
      referenceInterval: referenceLapService.getReferenceInterval(),
    }),
  };
};
