import { useMemo } from 'react'
import { useAppStore } from '@/store/appStore'
import type { DataSnapshot } from '@/db/queries'

/** Build the DataSnapshot consumed by lib/finance + db/queries from the store. */
export function useSnapshot(): DataSnapshot {
  const accounts = useAppStore((s) => s.accounts)
  const categories = useAppStore((s) => s.categories)
  const transactions = useAppStore((s) => s.transactions)
  const rates = useAppStore((s) => s.rates)
  const base = useAppStore((s) => s.baseCurrency)
  const transfersAsIncExp = useAppStore((s) => s.transfersAsIncExp)

  // The snapshot always holds the FULL dataset so every calculation (balances,
  // net worth, totals, charts) is unaffected by hidden accounts. Hiding only
  // suppresses an account from listing views — see `hiddenAccountIds` consumers.
  return useMemo(
    () => ({ accounts, categories, transactions, rates, base, transfersAsIncExp }),
    [accounts, categories, transactions, rates, base, transfersAsIncExp],
  )
}
