// Computes the head2head payload for callers that have checked the repository connection.
import irsdkRepository from '#repository/irsdk.repository.ts';
import sessionInfoRepository from '#repository/session-info.repository.ts';
import type { Car } from '#schema/car.schema.ts';
import type { Head2Head } from '#schema/head2head.schema.ts';
import { getDeltaBestLap } from '#service/best-lap-delta.service.ts';
import { computeCar } from '#service/car.service.ts';
import { getDeltaLastLap, type Delta } from '#service/delta.service.ts';
import * as GapService from '#service/gap.service.ts';
import { getSessionStandings } from '#service/session-standings.service.ts';
import { getRaceStandings, type Standing } from '#service/standings.service.ts';

type GetGapAndDeltaInput = {
  player: Car;
  ahead: Car | null;
  behind: Car | null;
  isRace: boolean;
};

type GetGapAndDeltaOutput = {
  gap: GapService.GetGapOutput;
  delta: Delta;
};

const getGapAndDelta = async ({
  player,
  ahead,
  behind,
  isRace,
}: GetGapAndDeltaInput): Promise<GetGapAndDeltaOutput> => {
  const gap = isRace
    ? await GapService.getGap({ ahead, player, behind })
    : { gapAhead: null, gapBehind: null };

  const delta = isRace
    ? getDeltaLastLap({ player, ahead, behind })
    : getDeltaBestLap({ player, ahead, behind });

  return { gap, delta };
};

type ComputeAheadAndBehindCarInput = {
  playerCar: Car;
  standings: Standing[];
};

type ComputeAheadAndBehindCarOutput = {
  aheadCar: Car | null;
  behindCar: Car | null;
};

const computeAheadAndBehindCar = async ({
  playerCar,
  standings,
}: ComputeAheadAndBehindCarInput): Promise<ComputeAheadAndBehindCarOutput> => {
  const aheadIdx = standings.find((s) => s.pos === playerCar.position - 1)?.carIdx ?? null;
  const behindIdx = standings.find((s) => s.pos === playerCar.position + 1)?.carIdx ?? null;

  const aheadCar: Car | null =
    aheadIdx !== null ? await computeCar({ carIdx: aheadIdx, standings }) : null;

  const behindCar: Car | null =
    behindIdx !== null ? await computeCar({ carIdx: behindIdx, standings }) : null;

  return { aheadCar, behindCar };
};

export const computeHead2Head = async (): Promise<Head2Head | null> => {
  const isRace = sessionInfoRepository.isRaceSession();

  const playerIdx = await irsdkRepository.getPlayerCarIdx();

  const standings = isRace ? await getRaceStandings() : await getSessionStandings();
  const sessionTime = await irsdkRepository.getSessionTime();

  const playerCar = await computeCar({ carIdx: playerIdx, standings });

  if (!playerCar) return null;

  if (playerCar.position === 0) {
    return {
      sessionTime,
      player: playerCar,
      ahead: null,
      behind: null,
      gapAhead: null,
      gapBehind: null,
      deltaAhead: null,
      deltaBehind: null,
    };
  }

  const { aheadCar, behindCar } = await computeAheadAndBehindCar({
    playerCar,
    standings,
  });

  const { gap, delta } = await getGapAndDelta({
    player: playerCar,
    ahead: aheadCar,
    behind: behindCar,
    isRace,
  });

  return {
    sessionTime,
    player: playerCar,
    ahead: aheadCar,
    behind: behindCar,
    gapAhead: gap.gapAhead,
    gapBehind: gap.gapBehind,
    deltaAhead: delta.deltaAhead,
    deltaBehind: delta.deltaBehind,
  };
};
