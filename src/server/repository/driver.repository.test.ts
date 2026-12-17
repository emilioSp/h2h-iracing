// Verifies driver data filtering and mapping during regression tests.
import { describe, expect, it } from 'vitest';

import driverRepository from '#repository/driver.repository.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';

describe('driver repository', () => {
  describe('getFilteredRawDrivers', () => {
    it('given iRacing reports two drivers in the player class and one in another class when drivers are filtered then it excludes the other class', async () => {
      irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/drivers/same-class.json');

      const drivers = await driverRepository.getFilteredRawDrivers();
      expect(drivers.map((driver) => driver.CarIdx)).toEqual([1, 2]);
    });

    it('given iRacing reports a driver with car index minus one when drivers are filtered then it excludes that driver', async () => {
      irsdkRepository.loadTelemetryFixture(
        'tests/fixtures/telemetry-mock/drivers/invalid-index.json',
      );

      const drivers = await driverRepository.getFilteredRawDrivers();
      expect(drivers.map((driver) => driver.CarIdx)).not.toContain(-1);
    });

    it('given iRacing reports a pace car when drivers are filtered then it excludes the pace car', async () => {
      irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/drivers/pace-car.json');

      const drivers = await driverRepository.getFilteredRawDrivers();
      expect(drivers.map((driver) => driver.CarIdx)).not.toContain(2);
    });
  });

  it('given the SDK reports complete driver data with a quoted name when driver info is refreshed then the driver is stored without wrapping quotes', async () => {
    irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/drivers/refresh.json');
    await driverRepository.refreshDriverInfo();

    expect(driverRepository.getDriverInfo(5)).toEqual({
      carIdx: 5,
      name: "Alice O'Connor",
      carNumber: '42',
      car: 'GT3 Car',
      iRating: 3500,
      license: 'A 4.50',
      classEstLapTime: 88.5,
      classRelSpeed: 52,
      classShortName: 'IMSA23',
    });
  });

  it('given iRacing reports three cars in the player class when player class car indices are requested then their indices are returned', async () => {
    irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/drivers/car-indices.json');

    expect(await driverRepository.getPlayerClassCarIdx()).toEqual([1, 2, 3]);
  });
});
