import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useSnapshot } from '@/hooks/useSnapshot'
import { useAppStore } from '@/store/appStore'
import { Card, SectionTitle, Stat, Button } from '@/components/ui'
import { EntityChip } from '@/components/EntityChip'
import { GroupBarChart } from '@/components/charts'
import { accountBalances, netWorth, type GroupTotal } from '@/lib/finance'
import { formatMoney } from '@/lib/format'

export default function Accounts() {
  const snap = useSnapshot()
  const navigate = useNavigate()
  const allAccounts = useAppStore((s) => s.accounts)
  const hiddenAccountIds = useAppStore((s) => s.hiddenAccountIds)
  const toggleHidden = useAppStore((s) => s.toggleAccountHidden)

  const native = useMemo(
    () => accountBalances(snap.accounts, snap.transactions),
    [snap.accounts, snap.transactions],
  )
  const nw = useMemo(
    () => netWorth(snap.accounts, snap.transactions, snap.rates, snap.base),
    [snap.accounts, snap.transactions, snap.rates, snap.base],
  )
  const txnCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of snap.transactions) {
      m.set(t.accountId, (m.get(t.accountId) ?? 0) + 1)
      if (t.toAccountId) m.set(t.toAccountId, (m.get(t.toAccountId) ?? 0) + 1)
    }
    return m
  }, [snap.transactions])

  const hiddenSet = useMemo(() => new Set(hiddenAccountIds), [hiddenAccountIds])
  const hiddenAccounts = useMemo(
    () => allAccounts.filter((a) => hiddenSet.has(a.id)),
    [allAccounts, hiddenSet],
  )

  const barData: GroupTotal[] = useMemo(
    () =>
      nw.perAccount
        .filter(
          (p) =>
            !hiddenSet.has(p.account.id) &&
            p.account.includeInBalance &&
            p.baseValue != null,
        )
        .map((p) => ({
          id: p.account.id,
          name: p.account.name,
          color: p.account.color,
          total: p.baseValue as number,
          count: txnCounts.get(p.account.id) ?? 0,
        }))
        .sort((a, b) => b.total - a.total),
    [nw.perAccount, txnCounts, hiddenSet],
  )

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Accounts</h1>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label={`Net worth (${snap.base})`}
          value={formatMoney(nw.total, snap.base)}
          accent="brand"
        />
        <Stat label="Accounts" value={snap.accounts.length} />
        <Stat
          label="In balance"
          value={snap.accounts.filter((a) => a.includeInBalance).length}
        />
        <Stat
          label="Currencies"
          value={new Set(snap.accounts.map((a) => a.currency)).size}
        />
      </div>

      <Card>
        <SectionTitle>Balances ({snap.base})</SectionTitle>
        <div className="mt-3">
          <GroupBarChart data={barData} currency={snap.base} />
        </div>
      </Card>

      <div>
        <SectionTitle>All accounts</SectionTitle>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {nw.perAccount
            .filter(({ account }) => !hiddenSet.has(account.id))
            .map(({ account, baseValue }) => {
            const bal = native.get(account.id) ?? 0
            return (
              <Card
                key={account.id}
                className="group relative space-y-2 transition hover:border-[var(--color-brand)]"
              >
                <button
                  type="button"
                  title="Hide this wallet from all views"
                  onClick={() => toggleHidden(account.id)}
                  className="absolute right-2 top-2 rounded-md p-1 text-[var(--color-muted)] opacity-0 transition hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)] focus:opacity-100 group-hover:opacity-100"
                  aria-label="Hide wallet"
                >
                  <EyeOff size={15} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/transactions?account=${encodeURIComponent(account.id)}`,
                    )
                  }
                  className="block w-full space-y-2 text-left"
                >
                  <div className="flex items-center justify-between pr-6">
                    <EntityChip
                      name={account.name}
                      icon={account.icon}
                      color={account.color}
                    />
                    <span className="text-xs text-[var(--color-muted)]">
                      {account.currency}
                    </span>
                  </div>
                  <div className="text-xl font-semibold tabular-nums">
                    {formatMoney(bal, account.currency)}
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
                    <span>
                      {(txnCounts.get(account.id) ?? 0).toLocaleString()} txns
                    </span>
                    {account.currency !== snap.base && baseValue != null && (
                      <span>≈ {formatMoney(baseValue, snap.base)}</span>
                    )}
                    {!account.includeInBalance && <span>Off balance</span>}
                  </div>
                </button>
              </Card>
            )
          })}
        </div>
      </div>

      {hiddenAccounts.length > 0 && (
        <div>
          <SectionTitle>Hidden ({hiddenAccounts.length})</SectionTitle>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Hidden wallets and their transactions are excluded from every view.
            Their data is preserved — unhide any time.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hiddenAccounts.map((account) => (
              <Card
                key={account.id}
                className="flex items-center justify-between gap-2 opacity-75"
              >
                <EntityChip
                  name={account.name}
                  icon={account.icon}
                  color={account.color}
                />
                <Button variant="ghost" onClick={() => toggleHidden(account.id)}>
                  <Eye size={15} />
                  Unhide
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
