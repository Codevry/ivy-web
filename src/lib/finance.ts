import type { Account, Category, Transaction, TransactionType } from '@/types'
import type { RateMap } from '@/lib/currency'
import { convert } from '@/lib/currency'
import { monthKey } from '@/lib/format'

export const UNCATEGORIZED = '__uncategorized__'

export interface TxnFilter {
  dateFrom?: number
  dateTo?: number
  types?: TransactionType[]
  accountIds?: string[]
  /** Category ids; use UNCATEGORIZED for transactions with no category. */
  categoryIds?: string[]
  /** Category ids to exclude; use UNCATEGORIZED for no-category transactions. */
  excludeCategoryIds?: string[]
  currencies?: string[]
  search?: string
}

export type AccountMap = Map<string, Account>
export type CategoryMap = Map<string, Category>

export function indexAccounts(accounts: Account[]): AccountMap {
  return new Map(accounts.map((a) => [a.id, a]))
}
export function indexCategories(categories: Category[]): CategoryMap {
  return new Map(categories.map((c) => [c.id, c]))
}

export function accountCurrency(accountId: string, accounts: AccountMap): string {
  return accounts.get(accountId)?.currency ?? ''
}

/** Apply a filter to a transaction list. */
export function filterTransactions(
  txns: Transaction[],
  filter: TxnFilter,
  accounts: AccountMap,
): Transaction[] {
  const search = filter.search?.trim().toLowerCase()
  return txns.filter((t) => {
    if (filter.dateFrom != null && t.dateTime < filter.dateFrom) return false
    if (filter.dateTo != null && t.dateTime > filter.dateTo) return false
    if (filter.types && filter.types.length && !filter.types.includes(t.type))
      return false
    if (filter.accountIds && filter.accountIds.length) {
      const hit =
        filter.accountIds.includes(t.accountId) ||
        (t.toAccountId != null && filter.accountIds.includes(t.toAccountId))
      if (!hit) return false
    }
    if (filter.categoryIds && filter.categoryIds.length) {
      const cat = t.categoryId ?? UNCATEGORIZED
      if (!filter.categoryIds.includes(cat)) return false
    }
    if (filter.excludeCategoryIds && filter.excludeCategoryIds.length) {
      const cat = t.categoryId ?? UNCATEGORIZED
      if (filter.excludeCategoryIds.includes(cat)) return false
    }
    if (filter.currencies && filter.currencies.length) {
      const cur = accountCurrency(t.accountId, accounts)
      if (!filter.currencies.includes(cur)) return false
    }
    if (search) {
      const hay = `${t.title ?? ''} ${t.description ?? ''}`.toLowerCase()
      if (!hay.includes(search)) return false
    }
    return true
  })
}

/** Balance of a single account in its OWN (native) currency. */
export function accountBalance(accountId: string, txns: Transaction[]): number {
  let bal = 0
  for (const t of txns) {
    if (t.type === 'INCOME' && t.accountId === accountId) bal += t.amount
    else if (t.type === 'EXPENSE' && t.accountId === accountId) bal -= t.amount
    else if (t.type === 'TRANSFER') {
      if (t.accountId === accountId) bal -= t.amount
      if (t.toAccountId === accountId) bal += t.toAmount ?? t.amount
    }
  }
  return bal
}

export function accountBalances(
  accounts: Account[],
  txns: Transaction[],
): Map<string, number> {
  const balances = new Map<string, number>()
  for (const a of accounts) balances.set(a.id, 0)
  for (const t of txns) {
    if (t.type === 'INCOME') {
      balances.set(t.accountId, (balances.get(t.accountId) ?? 0) + t.amount)
    } else if (t.type === 'EXPENSE') {
      balances.set(t.accountId, (balances.get(t.accountId) ?? 0) - t.amount)
    } else if (t.type === 'TRANSFER') {
      balances.set(t.accountId, (balances.get(t.accountId) ?? 0) - t.amount)
      if (t.toAccountId != null) {
        balances.set(
          t.toAccountId,
          (balances.get(t.toAccountId) ?? 0) + (t.toAmount ?? t.amount),
        )
      }
    }
  }
  return balances
}

export interface NetWorthResult {
  /** Total in base currency across included accounts that could be converted. */
  total: number
  /** Currencies that had no rate and were skipped. */
  missingCurrencies: string[]
  /** Per-account contribution (native balance + base value). */
  perAccount: {
    account: Account
    nativeBalance: number
    baseValue: number | null
  }[]
}

/** Net worth = sum of includeInBalance account balances, converted to base. */
export function netWorth(
  accounts: Account[],
  txns: Transaction[],
  rates: RateMap,
  base: string,
): NetWorthResult {
  const balances = accountBalances(accounts, txns)
  const missing = new Set<string>()
  let total = 0
  const perAccount = accounts.map((account) => {
    const nativeBalance = balances.get(account.id) ?? 0
    const baseValue = convert(nativeBalance, account.currency, base, rates)
    if (account.includeInBalance) {
      if (baseValue == null) missing.add(account.currency)
      else total += baseValue
    }
    return { account, nativeBalance, baseValue }
  })
  return { total, missingCurrencies: [...missing], perAccount }
}

/** Convert a transaction's primary amount to base; null if no rate. */
function txnToBase(
  t: Transaction,
  accounts: AccountMap,
  rates: RateMap,
  base: string,
): number | null {
  const cur = accountCurrency(t.accountId, accounts)
  return convert(t.amount, cur, base, rates)
}

export interface IncomeExpense {
  income: number
  expense: number
  net: number
  missingCurrencies: string[]
}

/**
 * Total income & expense in base currency. Transfers are excluded unless
 * `transfersAsIncExp` is set (mirrors Ivy's `transfers_as_inc_exp` pref).
 */
export function incomeExpenseTotals(
  txns: Transaction[],
  accounts: AccountMap,
  rates: RateMap,
  base: string,
  transfersAsIncExp = false,
): IncomeExpense {
  let income = 0
  let expense = 0
  const missing = new Set<string>()
  for (const t of txns) {
    const v = txnToBase(t, accounts, rates, base)
    if (t.type === 'INCOME') {
      if (v == null) missing.add(accountCurrency(t.accountId, accounts))
      else income += v
    } else if (t.type === 'EXPENSE') {
      if (v == null) missing.add(accountCurrency(t.accountId, accounts))
      else expense += v
    } else if (t.type === 'TRANSFER' && transfersAsIncExp) {
      // Treat the outflow as an expense (Ivy's interpretation).
      if (v == null) missing.add(accountCurrency(t.accountId, accounts))
      else expense += v
    }
  }
  return { income, expense, net: income - expense, missingCurrencies: [...missing] }
}

export interface MonthlyPoint {
  month: string // yyyy-MM
  income: number
  expense: number
  net: number
}

export function monthlyCashFlow(
  txns: Transaction[],
  accounts: AccountMap,
  rates: RateMap,
  base: string,
): MonthlyPoint[] {
  const map = new Map<string, MonthlyPoint>()
  for (const t of txns) {
    if (t.type === 'TRANSFER') continue
    const v = txnToBase(t, accounts, rates, base)
    if (v == null) continue
    const key = monthKey(t.dateTime)
    let p = map.get(key)
    if (!p) {
      p = { month: key, income: 0, expense: 0, net: 0 }
      map.set(key, p)
    }
    if (t.type === 'INCOME') p.income += v
    else p.expense += v
    p.net = p.income - p.expense
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month))
}

export interface GroupTotal {
  id: string
  name: string
  color?: number
  total: number
  count: number
}

/** Spending grouped by category (EXPENSE only), in base currency, desc. */
export function spendByCategory(
  txns: Transaction[],
  categories: CategoryMap,
  accounts: AccountMap,
  rates: RateMap,
  base: string,
): GroupTotal[] {
  const map = new Map<string, GroupTotal>()
  for (const t of txns) {
    if (t.type !== 'EXPENSE') continue
    const v = txnToBase(t, accounts, rates, base)
    if (v == null) continue
    const id = t.categoryId ?? UNCATEGORIZED
    const cat = t.categoryId ? categories.get(t.categoryId) : undefined
    let g = map.get(id)
    if (!g) {
      g = {
        id,
        name: cat?.name ?? 'Uncategorized',
        color: cat?.color,
        total: 0,
        count: 0,
      }
      map.set(id, g)
    }
    g.total += v
    g.count += 1
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

export type GroupMetric = 'expense' | 'income' | 'net'

/** Generic grouping used by the Reports builder. */
export function groupBy(
  txns: Transaction[],
  dimension: 'category' | 'account' | 'month' | 'currency',
  metric: GroupMetric,
  ctx: {
    accounts: AccountMap
    categories: CategoryMap
    rates: RateMap
    base: string
  },
): GroupTotal[] {
  const { accounts, categories, rates, base } = ctx
  const map = new Map<string, GroupTotal>()
  for (const t of txns) {
    if (t.type === 'TRANSFER') continue
    if (metric === 'expense' && t.type !== 'EXPENSE') continue
    if (metric === 'income' && t.type !== 'INCOME') continue
    const v = txnToBase(t, accounts, rates, base)
    if (v == null) continue
    const signed = t.type === 'EXPENSE' ? -v : v

    let id: string
    let name: string
    let color: number | undefined
    if (dimension === 'category') {
      id = t.categoryId ?? UNCATEGORIZED
      const c = t.categoryId ? categories.get(t.categoryId) : undefined
      name = c?.name ?? 'Uncategorized'
      color = c?.color
    } else if (dimension === 'account') {
      id = t.accountId
      const a = accounts.get(t.accountId)
      name = a?.name ?? 'Unknown'
      color = a?.color
    } else if (dimension === 'currency') {
      id = accountCurrency(t.accountId, accounts) || 'N/A'
      name = id
    } else {
      id = monthKey(t.dateTime)
      name = id
    }

    let g = map.get(id)
    if (!g) {
      g = { id, name, color, total: 0, count: 0 }
      map.set(id, g)
    }
    g.total += metric === 'net' ? signed : v
    g.count += 1
  }
  const arr = [...map.values()]
  return dimension === 'month'
    ? arr.sort((a, b) => a.id.localeCompare(b.id))
    : arr.sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
}
