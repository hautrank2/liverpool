const RADIANS = Math.PI / 180;
const LATITUDE = 53.431 * RADIANS;
const LONGITUDE = -2.961;
const DAY_MS = 86_400_000;

// NOAA solar position equations, evaluated in UTC for Anfield's coordinates.
const sunElevation = (now: number) => {
  const year = new Date(now).getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / DAY_MS;
  const day = (now - start) / DAY_MS;
  const phase = (2 * Math.PI / days) * (day - 0.5);
  const sin = Math.sin(phase);
  const cos = Math.cos(phase);
  const sin2 = Math.sin(2 * phase);
  const cos2 = Math.cos(2 * phase);
  const equation = 229.18 * (0.000075 + 0.001868 * cos - 0.032077 * sin - 0.014615 * cos2 - 0.040849 * sin2);
  const declination = 0.006918 - 0.399912 * cos + 0.070257 * sin - 0.006758 * cos2 +
    0.000907 * sin2 - 0.002697 * Math.cos(3 * phase) + 0.00148 * Math.sin(3 * phase);
  const solarMinutes = (day % 1) * 1440 + equation + 4 * LONGITUDE;
  const hourAngle = (solarMinutes / 4 - 180) * RADIANS;
  return Math.asin(Math.sin(LATITUDE) * Math.sin(declination) +
    Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(hourAngle)) / RADIANS;
};

const smooth = (value: number, from: number, to: number) => {
  const progress = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return progress * progress * (3 - 2 * progress);
};

export const stadiumLightingAt = (now: number) => {
  const elevation = sunElevation(now);
  return {
    daylight: smooth(elevation, -4, 8),
    horizonGlow: smooth(elevation, -8, -1),
    floodlight: 1 - smooth(elevation, -4, 3),
  };
};
