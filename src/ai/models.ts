const MODELS_ENDPOINT = 'https://openrouter.ai/api/v1/models'

export interface ModelInfo {
  id: string
  name: string
  contextLength: number | null
  /** USD per prompt token (raw, per-token). */
  promptPrice: number
  /** USD per completion token (raw, per-token). */
  completionPrice: number
}

interface ApiModel {
  id: string
  name?: string
  context_length?: number | null
  pricing?: { prompt?: string; completion?: string }
}

let cache: Promise<ModelInfo[]> | null = null

/** Fetch the OpenRouter model catalog (public, no auth). Cached per session. */
export function fetchModels(): Promise<ModelInfo[]> {
  if (!cache) {
    cache = (async () => {
      const res = await fetch(MODELS_ENDPOINT)
      if (!res.ok) {
        throw new Error(`Failed to load models (${res.status})`)
      }
      const json = (await res.json()) as { data?: ApiModel[] }
      const list = (json.data ?? []).map(
        (m): ModelInfo => ({
          id: m.id,
          name: m.name ?? m.id,
          contextLength: m.context_length ?? null,
          promptPrice: Number(m.pricing?.prompt ?? '0') || 0,
          completionPrice: Number(m.pricing?.completion ?? '0') || 0,
        }),
      )
      list.sort((a, b) => a.name.localeCompare(b.name))
      return list
    })()
    // Don't cache failures — allow a retry on the next open.
    cache.catch(() => {
      cache = null
    })
  }
  return cache
}

/** Format a per-token USD price as a per-1M-token figure, e.g. "$3.00". */
export function pricePerMillion(perToken: number): string {
  const perM = perToken * 1_000_000
  if (perM === 0) return 'Free'
  if (perM < 0.01) return `$${perM.toFixed(4)}`
  if (perM < 1) return `$${perM.toFixed(3)}`
  return `$${perM.toFixed(2)}`
}

/** Short "in / out per 1M" pricing label for a model. */
export function priceLabel(m: ModelInfo): string {
  if (m.promptPrice === 0 && m.completionPrice === 0) return 'Free'
  return `${pricePerMillion(m.promptPrice)} in · ${pricePerMillion(m.completionPrice)} out / 1M`
}
