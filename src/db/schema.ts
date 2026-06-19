import Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  Account,
  Category,
  Transaction,
  AppSettings,
  ImportMeta,
} from '@/types'

/** A cached/overridden FX rate row: 1 unit of `currency` = `rate` units of base. */
export interface FxRate {
  currency: string
  /** Rate to the base currency it was fetched/entered against. */
  rate: number
  base: string
  /** Epoch ms when fetched/entered. */
  updatedAt: number
  /** True when manually entered by the user (don't auto-overwrite). */
  manual: boolean
}

/** Saved report-builder configuration. */
export interface SavedReport {
  id: string
  name: string
  /** Serialized ReportConfig (see pages/Reports). */
  config: unknown
  createdAt: number
}

/** Free-form key/value store (sharedPrefs, app preferences). */
export interface KV {
  key: string
  value: unknown
}

export class IvyDB extends Dexie {
  accounts!: Table<Account, string>
  categories!: Table<Category, string>
  transactions!: Table<Transaction, string>
  appSettings!: Table<AppSettings, string>
  meta!: Table<ImportMeta, string>
  fxRates!: Table<FxRate, string>
  reports!: Table<SavedReport, string>
  kv!: Table<KV, string>

  constructor() {
    super('ivy-web')
    this.version(1).stores({
      accounts: 'id, name, currency',
      categories: 'id, name',
      // Compound/secondary indexes tuned for the Transactions filters.
      transactions:
        'id, accountId, toAccountId, categoryId, type, dateTime, amount',
      appSettings: 'id',
      meta: 'id',
      fxRates: 'currency',
      reports: 'id, createdAt',
      kv: 'key',
    })
  }
}

export const db = new IvyDB()

/** Wipe all imported data (used before importing a fresh backup). */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.accounts, db.categories, db.transactions, db.appSettings, db.meta],
    async () => {
      await Promise.all([
        db.accounts.clear(),
        db.categories.clear(),
        db.transactions.clear(),
        db.appSettings.clear(),
        db.meta.clear(),
      ])
    },
  )
}
