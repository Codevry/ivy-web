import {
  startOfMonth,
  startOfYear,
  subMonths,
  subYears,
  startOfDay,
  endOfDay,
} from 'date-fns'

export interface DateRange {
  from?: number
  to?: number
}

export type PresetKey =
  | 'all'
  | 'thisMonth'
  | 'last3m'
  | 'last6m'
  | 'last12m'
  | 'ytd'
  | 'last1y'
  | 'custom'

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: 'all', label: 'All time' },
  { key: 'thisMonth', label: 'This month' },
  { key: 'last3m', label: 'Last 3 months' },
  { key: 'last6m', label: 'Last 6 months' },
  { key: 'last12m', label: 'Last 12 months' },
  { key: 'ytd', label: 'Year to date' },
  { key: 'last1y', label: 'Last year' },
  { key: 'custom', label: 'Custom' },
]

export function presetRange(key: PresetKey, now = new Date()): DateRange {
  switch (key) {
    case 'thisMonth':
      return { from: startOfMonth(now).getTime() }
    case 'last3m':
      return { from: subMonths(now, 3).getTime() }
    case 'last6m':
      return { from: subMonths(now, 6).getTime() }
    case 'last12m':
      return { from: subMonths(now, 12).getTime() }
    case 'ytd':
      return { from: startOfYear(now).getTime() }
    case 'last1y':
      return { from: subYears(now, 1).getTime() }
    case 'all':
    case 'custom':
    default:
      return {}
  }
}

export function dayBounds(dateStr: string, kind: 'from' | 'to'): number | undefined {
  if (!dateStr) return undefined
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return undefined
  return kind === 'from' ? startOfDay(d).getTime() : endOfDay(d).getTime()
}
