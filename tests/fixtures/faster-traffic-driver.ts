// Supplies faster-class driver metadata when traffic tests select approaching cars.
import type { Driver } from '#schema/driver.schema.ts';

export const fasterDriver: Driver = {
  carIdx: 1,
  name: 'Faster Driver',
  carNumber: '1',
  car: 'Dallara P217 LMP2',
  iRating: 3000,
  license: 'A 3.51',
  classEstLapTime: 90.8601,
  classShortName: 'Dallara P217',
  classRelSpeed: 150,
};
