import type { Place } from './types'

export interface DayWeather { temperature: number; low: number; high: number; rain: boolean }
export type Forecast = Record<string, DayWeather>

const get = async (url: string) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`Weather service answered ${r.status}`)
  return r.json()
}

export async function findPlaces(query: string): Promise<Place[]> {
  const data = await get(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=${encodeURIComponent(query)}`)
  return (data.results ?? []).map((p: { name: string; admin1?: string; country?: string; latitude: number; longitude: number }) => ({
    name: [p.name, p.admin1, p.country].filter(Boolean).join(', '),
    latitude: p.latitude,
    longitude: p.longitude,
  }))
}

let cached: { key: string; at: number; value: Promise<Forecast> } | null = null

/** Two weeks of "feels like" temperatures, remembered for an hour. */
export function getForecast(place: Place): Promise<Forecast> {
  const key = `${place.latitude},${place.longitude}`
  if (cached?.key === key && Date.now() - cached.at < 3_600_000) return cached.value
  const value = get(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      '&daily=apparent_temperature_max,apparent_temperature_min,precipitation_probability_max&forecast_days=14&timezone=auto',
  ).then(({ daily: d }) =>
    Object.fromEntries(
      (d.time as string[]).map((date, i) => {
        const high = d.apparent_temperature_max[i], low = d.apparent_temperature_min[i]
        // You are mostly out in the daytime, so lean towards the high.
        return [date, { high, low, temperature: high * 0.7 + low * 0.3, rain: (d.precipitation_probability_max[i] ?? 0) >= 50 && high > 0 }]
      }),
    ),
  )
  cached = { key, at: Date.now(), value }
  value.catch(() => { cached = null })
  return value
}
