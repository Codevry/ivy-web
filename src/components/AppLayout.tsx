import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sparkles, Moon, Sun } from 'lucide-react'
import { Sidebar } from '@/components/Sidebar'
import { AIChatPanel } from '@/components/AIChatPanel'
import { Button } from '@/components/ui'
import { useAppStore } from '@/store/appStore'

export function AppLayout() {
  const [aiOpen, setAiOpen] = useState(false)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const meta = useAppStore((s) => s.meta)

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-bg)] text-[var(--color-fg)]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3">
          <div className="text-sm text-[var(--color-muted)]">
            {meta
              ? `${meta.transactionCount.toLocaleString()} transactions · base ${meta.baseCurrency}`
              : 'No data imported'}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </Button>
            <Button variant="primary" onClick={() => setAiOpen(true)}>
              <Sparkles size={16} />
              Ask AI
            </Button>
          </div>
        </header>
        <main id="scroll-root" className="min-h-0 flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
      <AIChatPanel open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  )
}
