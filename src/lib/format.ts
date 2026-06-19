import { format } from 'date-fns'

const currencyFormatters = new Map<string, Intl.NumberFormat>()

function getCurrencyFormatter(currency: string): Intl.NumberFormat {
  let fmt = currencyFormatters.get(currency)
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        maximumFractionDigits: 2,
      })
    } catch {
      // Unknown/invalid currency code — fall back to decimal + code suffix.
      fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
    }
    currencyFormatters.set(currency, fmt)
  }
  return fmt
}

/** Format an amount in its native currency, e.g. ₹1,234.50 or $99.00. */
export function formatMoney(amount: number, currency: string): string {
  const fmt = getCurrencyFormatter(currency)
  const out = fmt.format(amount)
  // When Intl couldn't use the currency style, append the code for clarity.
  return fmt.resolvedOptions().style === 'currency' ? out : `${out} ${currency}`
}

/** Compact money for charts/cards, e.g. ₹1.2M. */
export function formatMoneyCompact(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount)
  } catch {
    return formatMoney(amount, currency)
  }
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat().format(n)
}

export function formatDate(epochMs: number, pattern = 'dd MMM yyyy'): string {
  return format(new Date(epochMs), pattern)
}

export function formatDateTime(epochMs: number): string {
  return format(new Date(epochMs), 'dd MMM yyyy, HH:mm')
}

/** YYYY-MM month key for grouping. */
export function monthKey(epochMs: number): string {
  return format(new Date(epochMs), 'yyyy-MM')
}

export function monthLabel(key: string): string {
  // key is yyyy-MM
  const [y, m] = key.split('-').map(Number)
  return format(new Date(y, m - 1, 1), 'MMM yyyy')
}
