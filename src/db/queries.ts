/**
 * High-level query layer shared by the AI tools. Operates on a data snapshot
 * (the fully-loaded in-memory dataset from the store) plus the FX rate map, so
 * the AI and the UI compute identical numbers via lib/finance.
 */
import type { Account, Category, Transaction } from '@/types'
import type { RateMap } from '@/lib/currency'
import {
  filterTransactions,
  accountBalances,
  netWorth,
  incomeExpenseTotals,
  groupBy,
  indexAccounts,
  indexCategories,
  UNCATEGORIZED,
  type TxnFilter,
  type GroupMetric,
} from '@/lib/finance'

export interface DataSnapshot {
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  rates: RateMap
  base: string
  transfersAsIncExp: boolean
}

/** Resolve a category name (case-insensitive) to its id, or UNCATEGORIZED. */
export function resolveCategoryId(
  snap: DataSnapshot,
  nameOrId: string,
): string | undefined {
  if (nameOrId === UNCATEGORIZED) return UNCATEGORIZED
  const byId = snap.categories.find((c) => c.id === nameOrId)
  if (byId) return byId.id
  const byName = snap.categories.find(
    (c) => c.name.toLowerCase() === nameOrId.toLowerCase(),
  )
  return byName?.id
}

export function resolveAccountId(
  snap: DataSnapshot,
  nameOrId: string,
): string | undefined {
  const byId = snap.accounts.find((a) => a.id === nameOrId)
  if (byId) return byId.id
  const byName = snap.accounts.find(
    (a) => a.name.toLowerCase() === nameOrId.toLowerCase(),
  )
  return byName?.id
}

export function queryTransactions(snap: DataSnapshot, filter: TxnFilter) {
  const accounts = indexAccounts(snap.accounts)
  return filterTransactions(snap.transactions, filter, accounts)
}

export function summary(snap: DataSnapshot, filter: TxnFilter = {}) {
  const accounts = indexAccounts(snap.accounts)
  const txns = filterTransactions(snap.transactions, filter, accounts)
  const ie = incomeExpenseTotals(
    txns,
    accounts,
    snap.rates,
    snap.base,
    snap.transfersAsIncExp,
  )
  return {
    base: snap.base,
    transactionCount: txns.length,
    income: ie.income,
    expense: ie.expense,
    net: ie.net,
    missingCurrencies: ie.missingCurrencies,
  }
}

export function balances(snap: DataSnapshot) {
  const native = accountBalances(snap.accounts, snap.transactions)
  const nw = netWorth(snap.accounts, snap.transactions, snap.rates, snap.base)
  return {
    base: snap.base,
    netWorth: nw.total,
    missingCurrencies: nw.missingCurrencies,
    accounts: nw.perAccount.map((p) => ({
      name: p.account.name,
      currency: p.account.currency,
      includeInBalance: p.account.includeInBalance,
      nativeBalance: native.get(p.account.id) ?? 0,
      baseValue: p.baseValue,
    })),
  }
}

export function aggregate(
  snap: DataSnapshot,
  dimension: 'category' | 'account' | 'month' | 'currency',
  metric: GroupMetric,
  filter: TxnFilter = {},
) {
  const accounts = indexAccounts(snap.accounts)
  const categories = indexCategories(snap.categories)
  const txns = filterTransactions(snap.transactions, filter, accounts)
  return groupBy(txns, dimension, metric, {
    accounts,
    categories,
    rates: snap.rates,
    base: snap.base,
  })
}
