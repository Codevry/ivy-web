import { db } from '@/db/schema'
import type { FxRate } from '@/db/schema'

/**
 * Map of currency code -> value of 1 unit of that currency expressed in the
 * base currency. The base currency always maps to 1.
 */
export type RateMap = Record<string, number>

const API = 'https://open.er-api.com/v6/latest'

interface ErApiResponse {
  result: string
  base_code: string
  rates: Record<string, number>
}

/**
 * Fetch latest FX rates for `base` from the free open.er-api.com endpoint
 * (no API key required). Returns currency -> rate-to-base for the requested
 * currencies. Throws on network/API failure so callers can surface it.
 */
export async function fetchRatesFromApi(
  base: string,
  currencies: string[],
): Promise<RateMap> {
  const res = await fetch(`${API}/${encodeURIComponent(base)}`)
  if (!res.ok) throw new Error(`FX API returned ${res.status}`)
  const data = (await res.json()) as ErApiResponse
  if (data.result !== 'success' || !data.rates) {
    throw new Error('FX API response was not successful.')
  }
  const out: RateMap = {}
  for (const cur of currencies) {
    if (cur === base) {
      out[cur] = 1
      continue
    }
    // data.rates[cur] = units of `cur` per 1 base → invert to get base per cur.
    const perBase = data.rates[cur]
    if (perBase && perBase > 0) out[cur] = 1 / perBase
  }
  out[base] = 1
  return out
}

/** Persist fetched (non-manual) rates, preserving any manual overrides. */
export async function saveFetchedRates(
  base: string,
  rates: RateMap,
): Promise<void> {
  const now = Date.now()
  const existing = await db.fxRates.toArray()
  const manual = new Set(
    existing.filter((r) => r.manual && r.base === base).map((r) => r.currency),
  )
  const rows: FxRate[] = Object.entries(rates)
    .filter(([cur]) => !manual.has(cur))
    .map(([currency, rate]) => ({ currency, rate, base, updatedAt: now, manual: false }))
  await db.fxRates.bulkPut(rows)
}

/** Store a manual override rate for a single currency. */
export async function setManualRate(
  currency: string,
  rate: number,
  base: string,
): Promise<void> {
  await db.fxRates.put({
    currency,
    rate,
    base,
    updatedAt: Date.now(),
    manual: true,
  })
}

/** Load the rate map (currency -> base) for the given base currency. */
export async function loadRateMap(base: string): Promise<RateMap> {
  const rows = await db.fxRates.toArray()
  const map: RateMap = { [base]: 1 }
  for (const r of rows) {
    if (r.base === base) map[r.currency] = r.rate
  }
  return map
}

export async function loadFxRows(base: string): Promise<FxRate[]> {
  const rows = await db.fxRates.toArray()
  return rows.filter((r) => r.base === base).sort((a, b) => a.currency.localeCompare(b.currency))
}

/**
 * Convert `amount` from `from` currency into the base currency using `rates`.
 * Returns null when no rate is known (so callers can flag missing conversions).
 */
export function convert(
  amount: number,
  from: string,
  base: string,
  rates: RateMap,
): number | null {
  if (from === base) return amount
  const r = rates[from]
  if (r == null || Number.isNaN(r)) return null
  return amount * r
}

/** True when every currency in the list has a known rate to base. */
export function hasAllRates(
  currencies: string[],
  base: string,
  rates: RateMap,
): boolean {
  return currencies.every((c) => c === base || rates[c] != null)
}
