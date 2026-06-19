// Domain types mirroring the Ivy Wallet backup JSON structure.

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER'

export interface Account {
  id: string
  name: string
  currency: string
  /** Android ARGB 32-bit signed int from the backup. */
  color: number
  /** Ivy icon-set name, e.g. "cash". May be null. */
  icon: string | null
  includeInBalance: boolean
  isSynced?: boolean
}

export interface Category {
  id: string
  name: string
  color: number
  icon: string | null
}

export interface Transaction {
  id: string
  accountId: string
  type: TransactionType
  /** Amount in the source account's currency. */
  amount: number
  /** Epoch milliseconds. */
  dateTime: number
  categoryId?: string | null
  title?: string | null
  description?: string | null
  /** TRANSFER only: amount credited to the destination account (its currency). */
  toAmount?: number | null
  /** TRANSFER only: destination account id. */
  toAccountId?: string | null
}

export interface AppSettings {
  id: string
  name: string
  theme: string
  /** User's base/default currency. */
  currency: string
  bufferAmount: number
}

export interface SharedPrefs {
  transfers_as_inc_exp?: string
  show_notifications?: string
  hide_current_balance?: string
  lock_app?: string
  [k: string]: string | undefined
}

/** Shape of the decoded backup JSON. */
export interface BackupData {
  accounts: Account[]
  categories: Category[]
  settings: AppSettings[]
  transactions: Transaction[]
  sharedPrefs: SharedPrefs
}

/** Metadata about the currently imported backup (single row in Dexie). */
export interface ImportMeta {
  id: 'current'
  fileName: string
  importedAt: number
  accountCount: number
  categoryCount: number
  transactionCount: number
  /** Distinct currency codes present across accounts. */
  currencies: string[]
  /** Base currency resolved from settings (overridable by the user). */
  baseCurrency: string
}
