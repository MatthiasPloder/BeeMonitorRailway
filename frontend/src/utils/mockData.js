/**
 * Mock data generator for BeeMonitor
 * Simulates realistic beehive data over 30 days:
 * - Weight starts ~30kg, gradually increases (Tracht/nectar flow), with occasional drops (Schwarm/swarm)
 * - Inside temp ~34-36°C (brood nest), outside temp follows day/night cycle
 * - Battery fluctuates 60-90% (solar charging during day)
 */

const HIVE_ID = 'hive01';
const HIVE_NAME = 'Bienenstock Alpha';
const MEASUREMENTS_PER_DAY = 96; // every 15 minutes

function seededRandom(seed) {
  let s = seed;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function generateMockData() {
  const rand = seededRandom(42);
  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - 30);
  startDate.setHours(0, 0, 0, 0);

  const data = [];
  let weight = 30.2; // starting weight in kg
  let battery = 78; // starting battery percentage

  for (let day = 0; day < 30; day++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + day);

    // Simulate a swarm event around day 18 (weight drops ~2kg)
    const isSwarmDay = day === 18;

    // Daily weight trend: gradual increase from nectar flow
    const dailyWeightGain = day < 10 
      ? 0.15 + rand() * 0.1  // early spring: moderate gain
      : day < 20 
        ? 0.25 + rand() * 0.2  // peak nectar flow: stronger gain
        : 0.1 + rand() * 0.08; // late season: slowing down

    for (let measurement = 0; measurement < MEASUREMENTS_PER_DAY; measurement++) {
      const timestamp = new Date(date);
      timestamp.setMinutes(timestamp.getMinutes() + measurement * 15);

      // If we're past now, stop
      if (timestamp > now) break;

      const hour = timestamp.getHours();
      const minuteOfDay = hour * 60 + timestamp.getMinutes();

      // Weight simulation
      // Bees leave in morning (weight drops slightly), return in afternoon (weight increases)
      const foragerEffect = hour >= 8 && hour < 12
        ? -0.02 * (hour - 8) / 4 // bees leaving
        : hour >= 12 && hour < 18
          ? 0.03 * (hour - 12) / 6 // bees returning with nectar
          : 0;

      // Night evaporation (nectar drying)
      const evaporation = hour >= 22 || hour < 6 ? -0.001 : 0;

      const weightNoise = (rand() - 0.5) * 0.08;
      weight += (dailyWeightGain / MEASUREMENTS_PER_DAY) + foragerEffect / MEASUREMENTS_PER_DAY + evaporation + weightNoise * 0.01;

      // Swarm event: sudden drop
      if (isSwarmDay && measurement === 48) {
        weight -= 2.3;
      }

      weight = Math.max(25, weight); // floor

      // Inside temperature: brood nest is tightly regulated 34-36°C
      const insideTempBase = 35.0;
      const insideTempNoise = (rand() - 0.5) * 0.8;
      const insideTemp = insideTempBase + insideTempNoise;

      // Outside temperature: follows realistic day/night cycle
      // Peak ~14:00, low ~04:00
      const dayOfMonth = day;
      const seasonalBase = 12 + dayOfMonth * 0.15; // warming through the month
      const diurnalAmplitude = 6 + rand() * 2;
      const diurnalPhase = Math.sin((minuteOfDay - 240) / 1440 * 2 * Math.PI); // peaks at ~14:00
      const outsideTemp = seasonalBase + diurnalAmplitude * diurnalPhase + (rand() - 0.5) * 1.5;

      // Battery simulation
      // Solar charging during daylight, drain at night
      const solarCharge = hour >= 7 && hour < 19
        ? 0.05 * Math.sin((hour - 7) / 12 * Math.PI)
        : 0;
      const drain = -0.02;
      battery += (solarCharge + drain) / 4; // per 15 min
      battery = Math.min(95, Math.max(40, battery + (rand() - 0.5) * 0.3));

      data.push({
        hive_id: HIVE_ID,
        timestamp: Math.floor(timestamp.getTime() / 1000),
        date: timestamp.toISOString(),
        weight: Math.round(weight * 1000) / 1000,
        temp_inside: Math.round(insideTemp * 10) / 10,
        temp_outside: Math.round(outsideTemp * 10) / 10,
        battery_pct: Math.round(battery),
        battery: Math.round((3.3 + (battery / 100) * 0.9) * 100) / 100,
      });
    }
  }

  return data;
}

// Generate once and cache
let _cachedData = null;

export function getMockData() {
  if (!_cachedData) {
    _cachedData = generateMockData();
  }
  return _cachedData;
}

export function getMockLatest() {
  const data = getMockData();
  return data[data.length - 1];
}

export function getMockHives() {
  const latest = getMockLatest();
  return [
    {
      id: HIVE_ID,
      name: HIVE_NAME,
      location: 'Garten Süd',
      latest: latest,
    },
  ];
}

export function getMockHistoricalData(from, to) {
  const data = getMockData();
  const fromTs = from instanceof Date ? Math.floor(from.getTime() / 1000) : from;
  const toTs = to instanceof Date ? Math.floor(to.getTime() / 1000) : to;
  return data.filter((d) => d.timestamp >= fromTs && d.timestamp <= toTs);
}

export function getMockDailyData(days = 7) {
  const data = getMockData();
  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffTs = Math.floor(cutoff.getTime() / 1000);

  const filtered = data.filter((d) => d.timestamp >= cutoffTs);

  // Group by day, pick one representative per day (noon reading) or average
  const byDay = {};
  filtered.forEach((d) => {
    const dateKey = new Date(d.timestamp * 1000).toISOString().split('T')[0];
    if (!byDay[dateKey]) byDay[dateKey] = [];
    byDay[dateKey].push(d);
  });

  return Object.entries(byDay).map(([dateKey, readings]) => {
    const weights = readings.map((r) => r.weight);
    const insideTemps = readings.map((r) => r.temp_inside);
    const outsideTemps = readings.map((r) => r.temp_outside);
    const batteries = readings.map((r) => r.battery_pct);

    return {
      date: dateKey,
      weight_avg: Math.round((weights.reduce((a, b) => a + b, 0) / weights.length) * 100) / 100,
      weight_min: Math.round(Math.min(...weights) * 100) / 100,
      weight_max: Math.round(Math.max(...weights) * 100) / 100,
      temp_inside_avg: Math.round((insideTemps.reduce((a, b) => a + b, 0) / insideTemps.length) * 10) / 10,
      temp_outside_avg: Math.round((outsideTemps.reduce((a, b) => a + b, 0) / outsideTemps.length) * 10) / 10,
      temp_outside_min: Math.round(Math.min(...outsideTemps) * 10) / 10,
      temp_outside_max: Math.round(Math.max(...outsideTemps) * 10) / 10,
      battery_avg: Math.round(batteries.reduce((a, b) => a + b, 0) / batteries.length),
      readings_count: readings.length,
    };
  });
}

export function getMockWeightDelta(days = 7) {
  const daily = getMockDailyData(days + 1); // need one extra day for delta
  const deltas = [];
  for (let i = 1; i < daily.length; i++) {
    deltas.push({
      date: daily[i].date,
      delta: Math.round((daily[i].weight_avg - daily[i - 1].weight_avg) * 100) / 100,
    });
  }
  return deltas;
}
