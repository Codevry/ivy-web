/**
 * Tool definitions + executors exposed to the LLM. Each executor runs entirely
 * client-side against the in-memory data snapshot via db/queries, so the model
 * pulls exactly the slices it needs (the full 5k+ dataset never goes in-prompt).
 */
import type { DataSnapshot } from '@/db/queries'
import {
  queryTransactions,
  summary,
  balances,
  aggregate,
  resolveAccountId,
  resolveCategoryId,
} from '@/db/queries'
import type { TxnFilter } from '@/lib/finance'
import { convert } from '@/lib/currency'
import type { TransactionType } from '@/types'

export interface ToolDef {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

const filterSchema = {
  type: 'object',
  properties: {
    dateFrom: { type: 'string', description: 'ISO date (inclusive lower bound), e.g. 2025-01-01' },
    dateTo: { type: 'string', description: 'ISO date (inclusive upper bound), e.g. 2025-12-31' },
    types: {
      type: 'array',
      items: { type: 'string', enum: ['INCOME', 'EXPENSE', 'TRANSFER'] },
    },
    accounts: { type: 'array', items: { type: 'string' }, description: 'Account names or ids' },
    categories: {
      type: 'array',
      items: { type: 'string' },
      description: 'Category names or ids to include; use "Uncategorized" for none',
    },
    excludeCategories: {
      type: 'array',
      items: { type: 'string' },
      description: 'Category names or ids to exclude; use "Uncategorized" for none',
    },
    currencies: { type: 'array', items: { type: 'string' } },
    search: { type: 'string', description: 'Substring match on title/description' },
  },
}

export const TOOL_DEFS: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'get_overview',
      description:
        'Get accounts, categories, currencies, base currency, and the overall date range of the data. Call this first to learn what exists.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_balances',
      description:
        'Get current balance of every account (native currency + base-currency value) and total net worth.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_summary',
      description:
        'Get total income, expense, and net (in base currency) for an optional filter.',
      parameters: filterSchema,
    },
  },
  {
    type: 'function',
    function: {
      name: 'aggregate',
      description:
        'Group transactions and sum amounts (base currency). Use for "spending by category", "income by month", etc.',
      parameters: {
        type: 'object',
        properties: {
          dimension: { type: 'string', enum: ['category', 'account', 'month', 'currency'] },
          metric: { type: 'string', enum: ['expense', 'income', 'net'] },
          filter: filterSchema,
        },
        required: ['dimension', 'metric'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'query_transactions',
      description:
        'List individual transactions matching a filter. Returns at most `limit` rows. Use sortBy:"amount" for "top"/"largest" transactions, otherwise results are most-recent-first.',
      parameters: {
        type: 'object',
        properties: {
          filter: filterSchema,
          limit: { type: 'number', description: 'Max rows (default 50, max 200)' },
          sortBy: {
            type: 'string',
            enum: ['date', 'amount'],
            description:
              'Sort key. "date" = most recent first (default). "amount" = largest base-currency amount first, for top/largest queries.',
          },
        },
      },
    },
  },
]

interface RawFilter {
  dateFrom?: string
  dateTo?: string
  types?: TransactionType[]
  accounts?: string[]
  categories?: string[]
  excludeCategories?: string[]
  currencies?: string[]
  search?: string
}

function toTxnFilter(snap: DataSnapshot, raw: RawFilter = {}): TxnFilter {
  return {
    dateFrom: raw.dateFrom ? new Date(raw.dateFrom).getTime() : undefined,
    dateTo: raw.dateTo ? new Date(raw.dateTo + 'T23:59:59').getTime() : undefined,
    types: raw.types,
    accountIds: raw.accounts
      ?.map((a) => resolveAccountId(snap, a))
      .filter((x): x is string => !!x),
    categoryIds: raw.categories
      ?.map((c) => resolveCategoryId(snap, c))
      .filter((x): x is string => !!x),
    excludeCategoryIds: raw.excludeCategories
      ?.map((c) => resolveCategoryId(snap, c))
      .filter((x): x is string => !!x),
    currencies: raw.currencies,
    search: raw.search,
  }
}

/** Execute a tool call by name; returns a JSON-serializable result. */
export function runTool(
  snap: DataSnapshot,
  name: string,
  args: Record<string, unknown>,
): unknown {
  switch (name) {
    case 'get_overview': {
      const dates = snap.transactions.map((t) => t.dateTime)
      return {
        base: snap.base,
        currencies: [...new Set(snap.accounts.map((a) => a.currency))],
        accounts: snap.accounts.map((a) => ({
          name: a.name,
          currency: a.currency,
          includeInBalance: a.includeInBalance,
        })),
        categories: snap.categories.map((c) => c.name),
        transactionCount: snap.transactions.length,
        dateRange:
          dates.length > 0
            ? {
                from: new Date(Math.min(...dates)).toISOString().slice(0, 10),
                to: new Date(Math.max(...dates)).toISOString().slice(0, 10),
              }
            : null,
      }
    }
    case 'get_balances':
      return balances(snap)
    case 'get_summary':
      return summary(snap, toTxnFilter(snap, args as RawFilter))
    case 'aggregate': {
      const a = args as {
        dimension: 'category' | 'account' | 'month' | 'currency'
        metric: 'expense' | 'income' | 'net'
        filter?: RawFilter
      }
      return aggregate(snap, a.dimension, a.metric, toTxnFilter(snap, a.filter)).slice(0, 50)
    }
    case 'query_transactions': {
      const a = args as { filter?: RawFilter; limit?: number; sortBy?: 'date' | 'amount' }
      const limit = Math.min(a.limit ?? 50, 200)
      const accById = new Map(snap.accounts.map((acc) => [acc.id, acc]))
      // For amount sort, rank by base-currency value so cross-currency txns
      // compare fairly; unconvertible amounts fall back to their native value.
      const baseAmount = (t: { amount: number; accountId: string }) => {
        const cur = accById.get(t.accountId)?.currency ?? snap.base
        return Math.abs(convert(t.amount, cur, snap.base, snap.rates) ?? t.amount)
      }
      const sorted = queryTransactions(snap, toTxnFilter(snap, a.filter))
      if (a.sortBy === 'amount') {
        sorted.sort((x, y) => baseAmount(y) - baseAmount(x))
      } else {
        sorted.sort((x, y) => y.dateTime - x.dateTime)
      }
      const list = sorted.slice(0, limit)
      const catById = new Map(snap.categories.map((c) => [c.id, c]))
      return list.map((t) => ({
        date: new Date(t.dateTime).toISOString().slice(0, 10),
        type: t.type,
        amount: t.amount,
        currency: accById.get(t.accountId)?.currency,
        title: t.title ?? null,
        category: t.categoryId ? (catById.get(t.categoryId)?.name ?? null) : null,
        account: accById.get(t.accountId)?.name,
      }))
    }
    default:
      return { error: `Unknown tool: ${name}` }
  }
}
