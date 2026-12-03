import { Season, SurvivalState, TimePreset, WeatherState, WorldTimeState } from './types';

export const TIME_PRESET_MULTIPLIERS: Record<TimePreset, number> = {
  Slow: 10 / 60, // 1 real min = 10 in-game mins
  Realistic: 30 / 60, // 1 real min = 30 in-game mins (24h in 48m)
  Fast: 60 / 60, // 1 real min = 60 in-game mins
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SEASONS: Season[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
const MONTHS_BY_SEASON: Record<Season, string[]> = {
  Spring: ['Mar', 'Apr', 'May'],
  Summer: ['Jun', 'Jul', 'Aug'],
  Autumn: ['Sep', 'Oct', 'Nov'],
  Winter: ['Dec', 'Jan', 'Feb'],
};

/**
 * Exact Table 7 Period Labels.
 */
export function getPeriodLabel(hour24: number): string {
  const h = ((Math.floor(hour24) % 24) + 24) % 24;
  if (h <= 4) return 'Deep Night';
  if (h === 5) return 'Pre-Dawn';
  if (h <= 7) return 'Sunrise / Early Morning';
  if (h <= 11) return 'Morning';
  if (h <= 14) return 'Noon';
  if (h <= 16) return 'Afternoon';
  if (h <= 18) return 'Golden Hour / Sunset';
  if (h <= 21) return 'Evening';
  return 'Late Night';
}

export function getTimeBreakdown(state: WorldTimeState): {
  dayNumber: number;
  hour24: number;
  minute: number;
  weekday: string;
  monthLabel: string;
  dayOfMonth: number;
  year: number;
  timeLabel: string;
  periodLabel: string;
  sunElevationRad: number;
} {
  const adjustedMinutes = state.totalMinutes + state.timezoneOffsetHours * 60;
  const totalMinsSafe = Math.max(0, adjustedMinutes);
  const dayIndex = Math.floor(totalMinsSafe / 1440);
  const minutesOfDay = totalMinsSafe % 1440;
  const hour24 = Math.floor(minutesOfDay / 60);
  const minute = Math.floor(minutesOfDay % 60);

  const weekday = WEEKDAYS[dayIndex % 7];
  const dayOfSeason = dayIndex % 90;
  const monthInSeason = Math.floor(dayOfSeason / 30);
  const dayOfMonth = (dayOfSeason % 30) + 1;
  const year = 2026 + Math.floor(dayIndex / 360);
  const monthLabel = MONTHS_BY_SEASON[state.season][monthInSeason] ?? 'May';

  let timeLabel: string;
  if (state.use24Hour) {
    timeLabel = `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  } else {
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    timeLabel = `${h12}:${String(minute).padStart(2, '0')} ${ampm}`;
  }

  // Sun angle: 06:00 sunrise (0 rad), 12:00 zenith (pi/2), 18:00 sunset (pi)
  const dayFraction = minutesOfDay / 1440;
  const sunElevationRad = (dayFraction - 0.25) * Math.PI * 2;

  return {
    dayNumber: dayIndex + 1,
    hour24,
    minute,
    weekday,
    monthLabel,
    dayOfMonth,
    year,
    timeLabel,
    periodLabel: getPeriodLabel(hour24),
    sunElevationRad,
  };
}

export function computeAmbientTemperatureC(state: WorldTimeState, isForest: boolean): number {
  const { hour24 } = getTimeBreakdown(state);
  const seasonBase: Record<Season, number> = {
    Spring: 17,
    Summer: 27,
    Autumn: 13,
    Winter: 2,
  };
  let temp = seasonBase[state.season];

  // Diurnal curve: coolest around 04:00, warmest around 14:00
  const diurnal = Math.sin(((hour24 - 8) / 24) * Math.PI * 2) * 5.5;
  temp += diurnal;

  if (state.weather === 'Light Rain') temp -= 3;
  if (state.weather === 'Heavy Rain' || state.weather === 'Thunderstorm') temp -= 5;
  if (state.weather === 'Snowfall') temp -= 8;
  if (state.weather === 'Cloudy' || state.weather === 'Fog') temp -= 2;
  if (isForest) temp -= 1.5;

  return Math.round(temp * 10) / 10;
}

export function nextWeatherForSeason(current: WeatherState, season: Season, seed: number): WeatherState {
  const pool: Record<Season, WeatherState[]> = {
    Spring: ['Sunny', 'Sunny', 'Cloudy', 'Light Rain', 'Morning Mist', 'Fog'],
    Summer: ['Sunny', 'Sunny', 'Sunny', 'Cloudy', 'Light Rain', 'Heavy Rain', 'Thunderstorm'],
    Autumn: ['Cloudy', 'Sunny', 'Light Rain', 'Fog', 'Morning Mist', 'Heavy Rain', 'Thunderstorm'],
    Winter: ['Cloudy', 'Snowfall', 'Snowfall', 'Fog', 'Sunny', 'Morning Mist'],
  };
  const list = pool[season];
  const idx = Math.abs(Math.floor(seed)) % list.length;
  const candidate = list[idx];
  return candidate === current ? list[(idx + 1) % list.length] : candidate;
}

export function advanceWorldTime(state: WorldTimeState, realDtSec: number): WorldTimeState {
  const mult = TIME_PRESET_MULTIPLIERS[state.preset] ?? 0.5;
  const deltaInGameMins = realDtSec * mult;
  const nextTotal = state.totalMinutes + deltaInGameMins;

  // Auto-advance season every 90 in-game days
  const prevDay = Math.floor(state.totalMinutes / 1440);
  const nextDay = Math.floor(nextTotal / 1440);
  let nextSeason = state.season;
  if (nextDay > prevDay && nextDay % 90 === 0) {
    const idx = SEASONS.indexOf(state.season);
    nextSeason = SEASONS[(idx + 1) % SEASONS.length];
  }

  let nextWeather = state.weather;
  let nextWeatherTimer = state.weatherTimerSec - realDtSec;
  if (nextWeatherTimer <= 0) {
    nextWeather = nextWeatherForSeason(state.weather, nextSeason, nextTotal * 7.13);
    nextWeatherTimer = 95; // ~95 real seconds between smooth weather shifts
  }

  return {
    ...state,
    totalMinutes: nextTotal,
    season: nextSeason,
    weather: nextWeather,
    weatherTimerSec: nextWeatherTimer,
  };
}

export function executeSleep(
  timeState: WorldTimeState,
  survival: SurvivalState,
  hoursToSleep: number,
  inCombatOrWanted: boolean,
): {
  allowed: boolean;
  reason?: string;
  timeState: WorldTimeState;
  survival: SurvivalState;
} {
  if (inCombatOrWanted) {
    return {
      allowed: false,
      reason: 'Cannot sleep while wanted by police or in active danger.',
      timeState,
      survival,
    };
  }
  const safeHours = Math.max(1, Math.min(12, hoursToSleep));
  const nextTime: WorldTimeState = {
    ...timeState,
    totalMinutes: timeState.totalMinutes + safeHours * 60,
  };
  const nextSurvival: SurvivalState = {
    ...survival,
    energy: Math.min(100, survival.energy + safeHours * 14),
    stamina: survival.maxStamina,
    health: Math.min(survival.maxHealth, survival.health + safeHours * 5),
    hunger: Math.max(5, survival.hunger - safeHours * 2.5),
    thirst: Math.max(5, survival.thirst - safeHours * 3),
  };
  return {
    allowed: true,
    timeState: nextTime,
    survival: nextSurvival,
  };
}
