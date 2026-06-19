import { useRef, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { X, Send, Sparkles, Wrench } from 'lucide-react'
import { useAppStore } from '@/store/appStore'
import { useSnapshot } from '@/hooks/useSnapshot'
import { askAI, type ChatTurn, type ToolEvent } from '@/ai/openrouter'
import { Button, Spinner, cx } from '@/components/ui'

interface Msg extends ChatTurn {
  tools?: ToolEvent[]
}

const SUGGESTIONS = [
  'What did I spend the most on last year?',
  'Show my monthly net cash flow for 2025',
  'How much did I spend on Food & Drinks in 2025?',
  'Which account has the highest balance?',
]

export function AIChatPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const apiKey = useAppStore((s) => s.openRouterKey.trim())
  const model = useAppStore((s) => s.openRouterModel)
  const loaded = useAppStore((s) => s.loaded)
  const snapshot = useSnapshot()

  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, busy])

  async function send(text: string) {
    const q = text.trim()
    if (!q || busy) return
    setError(null)
    const history: Msg[] = [...messages, { role: 'user', content: q }]
    setMessages(history)
    setInput('')
    setBusy(true)
    const toolLog: ToolEvent[] = []
    try {
      const res = await askAI({
        apiKey,
        model,
        snapshot,
        history: history.map(({ role, content }) => ({ role, content })),
        onTool: (e) => toolLog.push(e),
      })
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: res.answer, tools: res.tools },
      ])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={cx(
        'fixed inset-0 z-40 transition',
        open ? 'pointer-events-auto' : 'pointer-events-none',
      )}
      aria-hidden={!open}
    >
      <div
        className={cx(
          'absolute inset-0 bg-black/30 transition-opacity',
          open ? 'opacity-100' : 'opacity-0',
        )}
        onClick={onClose}
      />
      <aside
        className={cx(
          'absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-xl transition-transform',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles size={18} className="text-[var(--color-brand)]" />
            Ask your data
          </div>
          <button onClick={onClose} aria-label="Close" className="text-[var(--color-muted)]">
            <X size={18} />
          </button>
        </header>

        {!apiKey ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[var(--color-muted)]">
            <p>Add your OpenRouter API key to chat with your finances.</p>
            <Link to="/settings">
              <Button variant="primary" onClick={onClose}>
                Add API key in Settings
              </Button>
            </Link>
          </div>
        ) : !loaded ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-[var(--color-muted)]">
            Import a backup first to ask questions about your data.
          </div>
        ) : (
          <>
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-auto p-4">
              {messages.length === 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-[var(--color-muted)]">
                    Ask anything about your transactions, spending, or accounts.
                  </p>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="block w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-left text-sm hover:bg-[var(--color-surface-2)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cx(
                    'flex',
                    m.role === 'user' ? 'justify-end' : 'justify-start',
                  )}
                >
                  <div
                    className={cx(
                      'max-w-[85%] rounded-2xl px-3 py-2 text-sm',
                      m.role === 'user'
                        ? 'bg-[var(--color-brand)] text-white'
                        : 'bg-[var(--color-surface-2)]',
                    )}
                  >
                    {m.tools && m.tools.length > 0 && (
                      <div className="mb-1.5 flex flex-wrap gap-1">
                        {m.tools.map((t, j) => (
                          <span
                            key={j}
                            className="inline-flex items-center gap-1 rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]"
                          >
                            <Wrench size={9} />
                            {t.name}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                </div>
              ))}
              {busy && (
                <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
                  <Spinner /> Thinking…
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-[var(--color-expense)]/40 bg-[var(--color-expense)]/10 px-3 py-2 text-sm text-[var(--color-expense)]">
                  {error}
                </div>
              )}
            </div>

            <form
              className="flex items-center gap-2 border-t border-[var(--color-border)] p-3"
              onSubmit={(e) => {
                e.preventDefault()
                void send(input)
              }}
            >
              <input
                className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-brand)]"
                placeholder="Ask about your spending…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={busy}
              />
              <Button type="submit" variant="primary" disabled={busy || !input.trim()}>
                <Send size={16} />
              </Button>
            </form>
          </>
        )}
      </aside>
    </div>
  )
}
