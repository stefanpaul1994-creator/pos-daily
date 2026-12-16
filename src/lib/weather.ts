import { useCallback, useEffect, useState } from 'react';
import { cache } from './db';
import type { GeoLoc } from './types';

export interface Weather {
  current: { temp: number; feels: number; code: number; humidity: number; wind: number; precip: number; isDay: boolean; uv: number };
  today: { min: number; max: number; precipProb: number; sunrise: string; sunset: string; uvMax: number };
  hourly: { time: string; temp: number; code: number; precipProb: number }[];
  daily: { date: string; min: number; max: number; code: number; precipProb: number }[];
  fetchedAt: number;
}

const TTL = 15 * 60 * 1000;

export async function fetchWeather(loc: Pick<GeoLoc, 'lat' | 'lon'>, force = false): Promise<{ data: Weather; stale: boolean; offline?: boolean }> {
  const key = `wx:${loc.lat.toFixed(3)},${loc.lon.toFixed(3)}`;
  const c = await cache.get<Weather>(key, TTL);
  if (c && !c.stale && !force) return { data: c.data, stale: false };
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,is_day,uv_index` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max` +
    `&timezone=Europe%2FBucharest&forecast_days=16`;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
    const j = await r.json();
    const nowIso = j.current.time as string; // ora locală
    const startIdx = Math.max(0, (j.hourly.time as string[]).findIndex((t) => t >= nowIso.slice(0, 13)));
    const data: Weather = {
      current: {
        temp: j.current.temperature_2m, feels: j.current.apparent_temperature, code: j.current.weather_code,
        humidity: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m, precip: j.current.precipitation,
        isDay: !!j.current.is_day, uv: j.current.uv_index ?? 0,
      },
      today: {
        min: j.daily.temperature_2m_min[0], max: j.daily.temperature_2m_max[0], precipProb: j.daily.precipitation_probability_max[0] ?? 0,
        sunrise: j.daily.sunrise[0].slice(11, 16), sunset: j.daily.sunset[0].slice(11, 16), uvMax: j.daily.uv_index_max[0] ?? 0,
      },
      hourly: (j.hourly.time as string[]).slice(startIdx, startIdx + 24).map((t, i) => ({
        time: t, temp: j.hourly.temperature_2m[startIdx + i], code: j.hourly.weather_code[startIdx + i], precipProb: j.hourly.precipitation_probability[startIdx + i] ?? 0,
      })),
      daily: (j.daily.time as string[]).map((d, i) => ({
        date: d, min: j.daily.temperature_2m_min[i], max: j.daily.temperature_2m_max[i], code: j.daily.weather_code[i], precipProb: j.daily.precipitation_probability_max[i] ?? 0,
      })),
      fetchedAt: Date.now(),
    };
    await cache.set(key, data);
    return { data, stale: false };
  } catch (e) {
    if (c) return { data: c.data, stale: true, offline: true };
    throw e;
  }
}

export function useWeather(loc?: Pick<GeoLoc, 'lat' | 'lon'>) {
  const [data, setData] = useState<Weather | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const load = useCallback(async (force = false) => {
    if (!loc) return;
    setLoading(true);
    try {
      const r = await fetchWeather(loc, force);
      setData(r.data); setOffline(!!r.offline); setError(null);
    } catch {
      setError('Nu s-au putut încărca datele meteo. Verifică conexiunea.');
    } finally { setLoading(false); }
  }, [loc?.lat, loc?.lon]);
  useEffect(() => {
    load();
    const t = window.setInterval(() => load(), TTL);
    const onRefresh = () => load(true);
    window.addEventListener('pos:refresh', onRefresh);
    return () => { window.clearInterval(t); window.removeEventListener('pos:refresh', onRefresh); };
  }, [load]);
  return { data, error, loading, offline, reload: () => load(true) };
}

export async function geocode(q: string): Promise<GeoLoc[]> {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=ro&format=json`);
  if (!r.ok) throw new Error('Geocodare eșuată');
  const j = await r.json();
  return (j.results || []).map((x: any) => ({ id: String(x.id), name: x.name, lat: x.latitude, lon: x.longitude, admin: [x.admin1, x.country].filter(Boolean).join(', ') }));
}

/** Coduri WMO → descriere în română + tip de pictogramă. */
export function wmo(code: number): { label: string; kind: 'sun' | 'partly' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { label: 'Senin', kind: 'sun' };
  if (code <= 2) return { label: code === 1 ? 'Predominant senin' : 'Parțial noros', kind: 'partly' };
  if (code === 3) return { label: 'Înnorat', kind: 'cloud' };
  if (code <= 48) return { label: 'Ceață', kind: 'fog' };
  if (code <= 57) return { label: 'Burniță', kind: 'drizzle' };
  if (code <= 67) return { label: 'Ploaie', kind: 'rain' };
  if (code <= 77) return { label: 'Ninsoare', kind: 'snow' };
  if (code <= 82) return { label: 'Averse', kind: 'rain' };
  if (code <= 86) return { label: 'Ninsoare abundentă', kind: 'snow' };
  return { label: 'Furtună', kind: 'storm' };
}

/** Prima oră din următoarele `hours` ore cu probabilitate de precipitații ≥ prag. */
export function rainFrom(w: Weather, threshold = 50, hours = 18) {
  return w.hourly.slice(0, hours).find((h) => h.precipProb >= threshold);
}
