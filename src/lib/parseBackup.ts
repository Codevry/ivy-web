import JSZip from 'jszip'
import { db, clearAllData } from '@/db/schema'
import type { BackupData, ImportMeta } from '@/types'

/**
 * Decode a byte buffer that may be UTF-16 (BE or LE, with BOM) or UTF-8.
 * Ivy Wallet backups are UTF-16 Big-Endian with a 0xFE 0xFF BOM, which
 * `TextDecoder('utf-8')` cannot read — so we sniff the BOM first.
 */
export function decodeText(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes)
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes)
  }
  // No BOM — assume UTF-8.
  return new TextDecoder('utf-8').decode(bytes)
}

/** Extract the JSON text from an uploaded file (zip containing one JSON, or raw JSON). */
export async function extractBackupText(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const isZip = file.name.toLowerCase().endsWith('.zip')
  if (!isZip) {
    return decodeText(buf)
  }
  const zip = await JSZip.loadAsync(buf)
  const jsonEntry = Object.values(zip.files).find(
    (f) => !f.dir && f.name.toLowerCase().endsWith('.json'),
  )
  if (!jsonEntry) {
    throw new Error('No JSON file found inside the backup zip.')
  }
  const inner = await jsonEntry.async('arraybuffer')
  return decodeText(inner)
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : []
}

/** Parse + validate backup JSON text into a normalized BackupData object. */
export function parseBackup(jsonText: string): BackupData {
  let raw: unknown
  try {
    raw = JSON.parse(jsonText)
  } catch {
    throw new Error('Backup file is not valid JSON.')
  }
  if (!raw || typeof raw !== 'object') {
    throw new Error('Unexpected backup format.')
  }
  const obj = raw as Record<string, unknown>
  const data: BackupData = {
    accounts: asArray(obj.accounts),
    categories: asArray(obj.categories),
    settings: asArray(obj.settings),
    transactions: asArray(obj.transactions),
    sharedPrefs:
      obj.sharedPrefs && typeof obj.sharedPrefs === 'object'
        ? (obj.sharedPrefs as BackupData['sharedPrefs'])
        : {},
  }
  if (data.accounts.length === 0 && data.transactions.length === 0) {
    throw new Error(
      'This does not look like an Ivy Wallet backup (no accounts or transactions found).',
    )
  }
  // Normalize: ensure includeInBalance defaults to true.
  data.accounts = data.accounts.map((a) => ({
    ...a,
    includeInBalance: a.includeInBalance ?? true,
  }))
  return data
}

/** Persist a parsed backup into IndexedDB, replacing any existing data. */
export async function importBackup(
  file: File,
): Promise<ImportMeta> {
  const text = await extractBackupText(file)
  const data = parseBackup(text)

  const currencies = Array.from(
    new Set(data.accounts.map((a) => a.currency).filter(Boolean)),
  ).sort()
  const baseCurrency =
    data.settings[0]?.currency || currencies[0] || 'USD'

  const meta: ImportMeta = {
    id: 'current',
    fileName: file.name,
    importedAt: Date.now(),
    accountCount: data.accounts.length,
    categoryCount: data.categories.length,
    transactionCount: data.transactions.length,
    currencies,
    baseCurrency,
  }

  await clearAllData()
  await db.transaction(
    'rw',
    [db.accounts, db.categories, db.transactions, db.appSettings, db.meta, db.kv],
    async () => {
      await db.accounts.bulkPut(data.accounts)
      await db.categories.bulkPut(data.categories)
      await db.transactions.bulkPut(data.transactions)
      if (data.settings.length) await db.appSettings.bulkPut(data.settings)
      await db.meta.put(meta)
      await db.kv.put({ key: 'sharedPrefs', value: data.sharedPrefs })
    },
  )
  return meta
}
