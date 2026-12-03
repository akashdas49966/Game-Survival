import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceWorldTime,
  executeSleep,
  getPeriodLabel,
  getTimeBreakdown,
} from './timeWeather';
import { SurvivalState, WorldTimeState } from './types';

test('Table 7 period labels map accurately across 24 hours', () => {
  assert.equal(getPeriodLabel(2), 'Deep Night');
  assert.equal(getPeriodLabel(5), 'Pre-Dawn');
  assert.equal(getPeriodLabel(6), 'Sunrise / Early Morning');
  assert.equal(getPeriodLabel(9), 'Morning');
  assert.equal(getPeriodLabel(13), 'Noon');
  assert.equal(getPeriodLabel(16), 'Afternoon');
  assert.equal(getPeriodLabel(18), 'Golden Hour / Sunset');
  assert.equal(getPeriodLabel(20), 'Evening');
  assert.equal(getPeriodLabel(23), 'Late Night');
});

test('Realistic preset advances 30 in-game minutes per 1 real minute (60s)', () => {
  const state: WorldTimeState = {
    totalMinutes: 8 * 60,
    preset: 'Realistic',
    use24Hour: true,
    timezoneOffsetHours: 0,
    season: 'Spring',
    weather: 'Sunny',
    weatherTimerSec: 95,
  };
  const next = advanceWorldTime(state, 60);
  assert.equal(next.totalMinutes, 8 * 60 + 30);
  assert.equal(getTimeBreakdown(next).timeLabel, '08:30');
});

test('Sleep blocks when wanted and advances clock + recovers energy when safe', () => {
  const timeState: WorldTimeState = {
    totalMinutes: 22 * 60,
    preset: 'Realistic',
    use24Hour: false,
    timezoneOffsetHours: 0,
    season: 'Spring',
    weather: 'Sunny',
    weatherTimerSec: 95,
  };
  const survival: SurvivalState = {
    health: 70,
    maxHealth: 100,
    armor: 0,
    stamina: 30,
    maxStamina: 100,
    hunger: 80,
    thirst: 80,
    energy: 25,
    temperatureC: 16,
    isCrouching: false,
    isSprinting: false,
  };

  const blocked = executeSleep(timeState, survival, 6, true);
  assert.equal(blocked.allowed, false);

  const slept = executeSleep(timeState, survival, 6, false);
  assert.equal(slept.allowed, true);
  assert.equal(slept.timeState.totalMinutes, 28 * 60);
  assert.ok(slept.survival.energy > survival.energy);
  assert.equal(slept.survival.stamina, 100);
});
