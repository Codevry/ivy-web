import { create } from 'zustand'
import { db } from '@/db/schema'
import { importBackup } from '@/lib/parseBackup'
import {
  fetchRatesFromApi,
  saveFetchedRates,
  loadRateMap,
  setManualRate as persistManualRate,
} from '@/lib/currency'
import type { RateMap } from '@/lib/currency'
import { indexAccounts, indexCategories } from '@/lib/finance'
import type { AccountMap, CategoryMap } from '@/lib/finance'
import type {
  Account,
  AppSettings,
  Category,
  ImportMeta,
  SharedPrefs,
  Transaction,
} from '@/types'

type Theme = 'light' | 'dark'
type FxStatus = 'idle' | 'loading' | 'ready' | 'error'

const LS = {
  key: 'ivy.openrouter.key',
  model: 'ivy.openrouter.model',
  theme: 'ivy.theme',
  base: 'ivy.baseCurrency',
  hidden: 'ivy.hiddenAccounts',
}

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

function loadHiddenAccounts(): string[] {
  try {
    const raw = localStorage.getItem(LS.hidden)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

interface AppState {
  loaded: boolean
  loading: boolean

  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  settings: AppSettings | null
  sharedPrefs: SharedPrefs
  meta: ImportMeta | null

  accountMap: AccountMap
  categoryMap: CategoryMap

  baseCurrency: string
  rates: RateMap
  fxStatus: FxStatus
  fxError: string | null
  fxUpdatedAt: number | null

  openRouterKey: string
  openRouterModel: string
  theme: Theme

  transfersAsIncExp: boolean
  /** Account ids hidden from all views (data is preserved). */
  hiddenAccountIds: string[]

  init: () => Promise<void>
  importFile: (file: File) => Promise<ImportMeta>
  refreshRates: () => Promise<void>
  reloadRates: () => Promise<void>
  setManualRate: (currency: string, rate: number) => Promise<void>
  setBaseCurrency: (currency: string) => Promise<void>
  setOpenRouter: (key: string, model: string) => void
  setTheme: (theme: Theme) => void
  toggleAccountHidden: (id: string) => void
}

export const useAppStore = create<AppState>((set, get) => ({
  loaded: false,
  loading: true,

  accounts: [],
  categories: [],
  transactions: [],
  settings: null,
  sharedPrefs: {},
  meta: null,

  accountMap: new Map(),
  categoryMap: new Map(),

  baseCurrency: 'USD',
  rates: {},
  fxStatus: 'idle',
  fxError: null,
  fxUpdatedAt: null,

  openRouterKey: localStorage.getItem(LS.key) ?? '',
  openRouterModel:
    localStorage.getItem(LS.model) ?? 'anthropic/claude-sonnet-4.5',
  theme: (localStorage.getItem(LS.theme) as Theme) ?? 'light',

  transfersAsIncExp: false,
  hiddenAccountIds: loadHiddenAccounts(),

  async init() {
    applyTheme(get().theme)
    set({ loading: true })
    const meta = await db.meta.get('current')
    if (!meta) {
      set({ loaded: false, loading: false })
      return
    }
    const [accounts, categories, transactions, settingsRows, sharedKv] =
      await Promise.all([
        db.accounts.toArray(),
        db.categories.toArray(),
        db.transactions.toArray(),
        db.appSettings.toArray(),
        db.kv.get('sharedPrefs'),
      ])
    const sharedPrefs = (sharedKv?.value as SharedPrefs) ?? {}
    const baseCurrency =
      localStorage.getItem(LS.base) || meta.baseCurrency

    set({
      loaded: true,
      loading: false,
      accounts,
      categories,
      transactions,
      settings: settingsRows[0] ?? null,
      sharedPrefs,
      meta,
      accountMap: indexAccounts(accounts),
      categoryMap: indexCategories(categories),
      baseCurrency,
      transfersAsIncExp: sharedPrefs.transfers_as_inc_exp === 'true',
    })

    await get().reloadRates()
    // Auto-fetch if multi-currency and rates are missing/stale.
    if (meta.currencies.length > 1) {
      const rates = get().rates
      const missing = meta.currencies.some(
        (c) => c !== baseCurrency && rates[c] == null,
      )
      if (missing) await get().refreshRates()
    }
  },

  async importFile(file) {
    set({ loading: true })
    const meta = await importBackup(file)
    set({ loading: false })
    await get().init()
    return meta
  },

  async reloadRates() {
    const base = get().baseCurrency
    const rates = await loadRateMap(base)
    const rows = await db.fxRates.toArray()
    const latest = rows
      .filter((r) => r.base === base)
      .reduce((m, r) => Math.max(m, r.updatedAt), 0)
    set({ rates, fxUpdatedAt: latest || null })
  },

  async refreshRates() {
    const { baseCurrency, meta } = get()
    const currencies = meta?.currencies ?? []
    if (currencies.length <= 1) return
    set({ fxStatus: 'loading', fxError: null })
    try {
      const fetched = await fetchRatesFromApi(baseCurrency, currencies)
      await saveFetchedRates(baseCurrency, fetched)
      await get().reloadRates()
      set({ fxStatus: 'ready' })
    } catch (e) {
      set({
        fxStatus: 'error',
        fxError: e instanceof Error ? e.message : 'Failed to fetch FX rates',
      })
    }
  },

  async setManualRate(currency, rate) {
    await persistManualRate(currency, rate, get().baseCurrency)
    await get().reloadRates()
  },

  async setBaseCurrency(currency) {
    localStorage.setItem(LS.base, currency)
    set({ baseCurrency: currency })
    await get().reloadRates()
    await get().refreshRates()
  },

  setOpenRouter(key, model) {
    localStorage.setItem(LS.key, key)
    localStorage.setItem(LS.model, model)
    set({ openRouterKey: key, openRouterModel: model })
  },

  setTheme(theme) {
    localStorage.setItem(LS.theme, theme)
    applyTheme(theme)
    set({ theme })
  },

  toggleAccountHidden(id) {
    const current = get().hiddenAccountIds
    const next = current.includes(id)
      ? current.filter((x) => x !== id)
      : [...current, id]
    localStorage.setItem(LS.hidden, JSON.stringify(next))
    set({ hiddenAccountIds: next })
  },
}))
