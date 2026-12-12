/**
 * Værvarsel fra Meteorologisk institutt (api.met.no, Locationforecast 2.0, gratis, CC BY 4.0).
 * MET krever en User-Agent som identifiserer appen, og at vi cacher: vi holder svaret i 30 min
 * og runder koordinatene til 4 desimaler slik MET ber om.
 */

export interface ForecastPoint {
  time: string; // ISO
  temp: number; // °C
  /** Nedbør (mm) i perioden som starter ved `time`. */
  precipMm: number;
  hours: number;
}

const cache = new Map<string, { at: number; points: ForecastPoint[] }>();

interface MetResponse {
  properties: {
    timeseries: {
      time: string;
      data: {
        instant: { details: { air_temperature: number } };
        next_1_hours?: { details: { precipitation_amount: number } };
        next_6_hours?: { details: { precipitation_amount: number } };
      };
    }[];
  };
}

export function parseMet(json: MetResponse): ForecastPoint[] {
  const ts = json.properties.timeseries;
  const out: ForecastPoint[] = [];
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    const d = t.data;
    // Første døgn har timesverdier; senere bare 6-timers. Ikke tell samme nedbør to ganger.
    const nextTime = ts[i + 1] ? new Date(ts[i + 1].time).getTime() : null;
    const step = nextTime ? (nextTime - new Date(t.time).getTime()) / 3600e3 : 6;
    if (d.next_1_hours && step <= 1) out.push({ time: t.time, temp: d.instant.details.air_temperature, precipMm: d.next_1_hours.details.precipitation_amount, hours: 1 });
    else if (d.next_6_hours) out.push({ time: t.time, temp: d.instant.details.air_temperature, precipMm: d.next_6_hours.details.precipitation_amount * Math.min(1, step / 6), hours: Math.min(6, step) });
    else out.push({ time: t.time, temp: d.instant.details.air_temperature, precipMm: 0, hours: step });
  }
  return out;
}

export async function getForecast(lat: number, lon: number): Promise<ForecastPoint[]> {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60000) return hit.points;
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": process.env.MET_USER_AGENT || "fjordly-pms/0.1 (hyttedrift)", Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`MET svarte ${res.status}`);
  const points = parseMet((await res.json()) as MetResponse);
  cache.set(key, { at: Date.now(), points });
  return points;
}

/**
 * Snø (cm) i et tidsrom: nedbør som faller når det er under +0,5 °C, regnet som 1 mm vann ≈ 1 cm snø
 * (vanlig tommelfingerregel; tørr kuldesnø gir mer).
 */
export function snowCm(points: ForecastPoint[], from: Date, to: Date): number {
  let sum = 0;
  for (const p of points) {
    const t = new Date(p.time).getTime();
    if (t < from.getTime() || t >= to.getTime()) continue;
    if (p.temp <= 0.5) sum += p.precipMm;
  }
  return Math.round(sum * 10) / 10;
}

export function minTemp(points: ForecastPoint[], from: Date, to: Date): number | null {
  const temps = points.filter((p) => {
    const t = new Date(p.time).getTime();
    return t >= from.getTime() && t < to.getTime();
  });
  return temps.length ? Math.min(...temps.map((p) => p.temp)) : null;
}
