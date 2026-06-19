import { useRef, useState } from 'react'
import {
  Upload,
  RefreshCw,
  KeyRound,
  Coins,
  Trash2,
  CheckCircle2,
} from 'lucide-react'
import { useAppStore } from '@/store/appStore'
import { Card, Button, Input, Select, SectionTitle, Spinner } from '@/components/ui'
import { formatDateTime } from '@/lib/format'
import { clearAllData } from '@/db/schema'

const COMMON_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'CHF', 'CNY', 'SGD', 'AED',
]

const MODELS = [
  'anthropic/claude-sonnet-4.5',
  'anthropic/claude-3.5-sonnet',
  'openai/gpt-4o',
  'openai/gpt-4o-mini',
  'google/gemini-2.0-flash-001',
  'meta-llama/llama-3.3-70b-instruct',
]

export default function Settings() {
  const store = useAppStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [importErr, setImportErr] = useState<string | null>(null)

  const [keyDraft, setKeyDraft] = useState(store.openRouterKey)
  const [modelDraft, setModelDraft] = useState(store.openRouterModel)
  const [keySaved, setKeySaved] = useState(false)

  async function onFile(file: File | undefined) {
    if (!file) return
    setImporting(true)
    setImportErr(null)
    setImportMsg(null)
    try {
      const meta = await store.importFile(file)
      setImportMsg(
        `Imported ${meta.accountCount} accounts, ${meta.categoryCount} categories, ${meta.transactionCount.toLocaleString()} transactions.`,
      )
    } catch (e) {
      setImportErr(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  const baseOptions = [
    ...new Set([...(store.meta?.currencies ?? []), ...COMMON_CURRENCIES]),
  ]
  const multiCurrency = (store.meta?.currencies.length ?? 0) > 1

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      {/* Import */}
      <Card className="space-y-3">
        <SectionTitle>Backup data</SectionTitle>
        {store.meta ? (
          <div className="text-sm text-[var(--color-muted)]">
            Current: <strong className="text-[var(--color-fg)]">{store.meta.fileName}</strong>{' '}
            · imported {formatDateTime(store.meta.importedAt)} ·{' '}
            {store.meta.transactionCount.toLocaleString()} transactions
          </div>
        ) : (
          <div className="text-sm text-[var(--color-muted)]">
            No backup imported yet. Upload an Ivy Wallet <code>.zip</code> or{' '}
            <code>.json</code> export. Everything stays in this browser.
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".zip,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? <Spinner /> : <Upload size={16} />}
            {store.meta ? 'Replace backup' : 'Upload backup'}
          </Button>
          {importMsg && (
            <span className="flex items-center gap-1 text-sm text-[var(--color-income)]">
              <CheckCircle2 size={15} /> {importMsg}
            </span>
          )}
        </div>
        {importErr && (
          <div className="rounded-lg border border-[var(--color-expense)]/40 bg-[var(--color-expense)]/10 px-3 py-2 text-sm text-[var(--color-expense)]">
            {importErr}
          </div>
        )}
      </Card>

      {/* Currency */}
      {store.meta && (
        <Card className="space-y-3">
          <SectionTitle>Currency</SectionTitle>
          <label className="flex items-center gap-2 text-sm">
            <Coins size={16} className="text-[var(--color-muted)]" />
            Base currency
            <Select
              value={store.baseCurrency}
              onChange={(e) => store.setBaseCurrency(e.target.value)}
            >
              {baseOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </label>

          {multiCurrency ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--color-muted)]">
                  Exchange rates (1 unit → {store.baseCurrency})
                  {store.fxUpdatedAt && (
                    <> · updated {formatDateTime(store.fxUpdatedAt)}</>
                  )}
                </span>
                <Button onClick={() => store.refreshRates()} disabled={store.fxStatus === 'loading'}>
                  {store.fxStatus === 'loading' ? <Spinner /> : <RefreshCw size={14} />}
                  Refresh
                </Button>
              </div>
              {store.fxStatus === 'error' && (
                <div className="rounded-lg border border-[var(--color-expense)]/40 bg-[var(--color-expense)]/10 px-3 py-2 text-sm text-[var(--color-expense)]">
                  {store.fxError} — you can enter rates manually below.
                </div>
              )}
              <div className="space-y-1">
                {store.meta.currencies
                  .filter((c) => c !== store.baseCurrency)
                  .map((c) => (
                    <RateRow key={c} currency={c} />
                  ))}
              </div>
            </div>
          ) : (
            <div className="text-sm text-[var(--color-muted)]">
              Single-currency data ({store.baseCurrency}). No conversion needed.
            </div>
          )}
        </Card>
      )}

      {/* AI */}
      <Card className="space-y-3">
        <SectionTitle>AI (OpenRouter)</SectionTitle>
        <p className="text-sm text-[var(--color-muted)]">
          Your key is stored only in this browser and used to call OpenRouter
          directly. Get one at{' '}
          <a
            href="https://openrouter.ai/keys"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--color-brand)]"
          >
            openrouter.ai/keys
          </a>
          .
        </p>
        <label className="block text-sm">
          <span className="mb-1 flex items-center gap-2 text-[var(--color-muted)]">
            <KeyRound size={15} /> API key
          </span>
          <Input
            type="password"
            placeholder="sk-or-..."
            value={keyDraft}
            onChange={(e) => {
              setKeyDraft(e.target.value)
              setKeySaved(false)
            }}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-[var(--color-muted)]">Model</span>
          <Input
            list="or-models"
            value={modelDraft}
            onChange={(e) => {
              setModelDraft(e.target.value)
              setKeySaved(false)
            }}
          />
          <datalist id="or-models">
            {MODELS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            onClick={() => {
              store.setOpenRouter(keyDraft.trim(), modelDraft.trim())
              setKeySaved(true)
            }}
          >
            Save
          </Button>
          {keySaved && (
            <span className="flex items-center gap-1 text-sm text-[var(--color-income)]">
              <CheckCircle2 size={15} /> Saved
            </span>
          )}
        </div>
      </Card>

      {/* Appearance + data */}
      <Card className="space-y-3">
        <SectionTitle>Appearance</SectionTitle>
        <label className="flex items-center gap-2 text-sm">
          Theme
          <Select
            value={store.theme}
            onChange={(e) => store.setTheme(e.target.value as 'light' | 'dark')}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        </label>
      </Card>

      {store.meta && (
        <Card className="space-y-3">
          <SectionTitle>Danger zone</SectionTitle>
          <Button
            variant="danger"
            onClick={async () => {
              if (confirm('Delete all imported data from this browser?')) {
                await clearAllData()
                await store.init()
              }
            }}
          >
            <Trash2 size={15} /> Clear imported data
          </Button>
        </Card>
      )}
    </div>
  )
}

function RateRow({ currency }: { currency: string }) {
  const store = useAppStore()
  const current = store.rates[currency]
  const [draft, setDraft] = useState('')
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-12 font-medium">{currency}</span>
      <Input
        type="number"
        step="any"
        className="w-40"
        placeholder={current != null ? String(current) : 'rate'}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <Button
        variant="ghost"
        onClick={() => {
          const r = Number(draft)
          if (r > 0) {
            store.setManualRate(currency, r)
            setDraft('')
          }
        }}
      >
        Set
      </Button>
      <span className="text-xs text-[var(--color-muted)]">
        {current != null ? `1 ${currency} = ${current.toFixed(4)} ${store.baseCurrency}` : 'no rate'}
      </span>
    </div>
  )
}
