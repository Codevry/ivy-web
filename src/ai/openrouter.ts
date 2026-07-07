import type { DataSnapshot } from '@/db/queries'
import { TOOL_DEFS, runTool } from '@/ai/tools'

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

interface ApiMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string | null
  tool_calls?: ToolCall[]
  tool_call_id?: string
}

interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

export interface ToolEvent {
  name: string
  args: Record<string, unknown>
}

function systemPrompt(snap: DataSnapshot): string {
  const today = new Date().toISOString().slice(0, 10)
  return [
    'You are a financial analyst assistant embedded in a read-only web app over the user\'s Ivy Wallet data.',
    `The base/reporting currency is ${snap.base}. Monetary totals from tools are already converted to ${snap.base} unless a native currency is shown.`,
    'Always use the provided tools to get real numbers — never guess or fabricate figures.',
    'Call get_overview first if you are unsure what accounts/categories exist.',
    'Be concise. Format money with currency symbols/codes and use short tables or bullets when helpful.',
    'If a tool reports missingCurrencies, mention that those amounts were excluded due to missing FX rates.',
    `Today's date is ${today}. Resolve relative date ranges ("last 3 months", "this year", "last 30 days") against today's date and pass concrete dateFrom/dateTo to the tools. Never assume the data ends today — call get_overview to see the actual date range if a relative range returns nothing.`,
    'For "top"/"largest"/"biggest" transactions, call query_transactions with sortBy:"amount" so results are ordered by amount, not date.',
  ].join('\n')
}

export interface AskResult {
  answer: string
  tools: ToolEvent[]
}

/**
 * Run a tool-calling conversation. `history` is the visible transcript; the
 * latest user turn should already be the last entry. Returns the final answer
 * plus the tool calls performed (for display).
 */
export async function askAI(opts: {
  apiKey: string
  model: string
  snapshot: DataSnapshot
  history: ChatTurn[]
  onTool?: (e: ToolEvent) => void
  signal?: AbortSignal
}): Promise<AskResult> {
  const { apiKey, model, snapshot, history, onTool, signal } = opts
  const key = apiKey.trim()
  if (!key) {
    throw new Error('No OpenRouter API key set. Add one in Settings → AI.')
  }
  const messages: ApiMessage[] = [
    { role: 'system', content: systemPrompt(snapshot) },
    ...history.map((h) => ({ role: h.role, content: h.content })),
  ]
  const toolsUsed: ToolEvent[] = []

  for (let i = 0; i < 8; i++) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': location.origin,
        'X-Title': 'Ivy Web',
      },
      body: JSON.stringify({
        model,
        messages,
        tools: TOOL_DEFS,
        tool_choice: 'auto',
      }),
      signal,
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 300)}`)
    }
    const data = await res.json()
    const msg = data.choices?.[0]?.message as ApiMessage | undefined
    if (!msg) throw new Error('No response from model.')

    messages.push({
      role: 'assistant',
      content: msg.content ?? '',
      tool_calls: msg.tool_calls,
    })

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return { answer: msg.content ?? '', tools: toolsUsed }
    }

    for (const call of msg.tool_calls) {
      let args: Record<string, unknown> = {}
      try {
        args = call.function.arguments ? JSON.parse(call.function.arguments) : {}
      } catch {
        args = {}
      }
      const event: ToolEvent = { name: call.function.name, args }
      toolsUsed.push(event)
      onTool?.(event)
      let result: unknown
      try {
        result = runTool(snapshot, call.function.name, args)
      } catch (e) {
        result = { error: e instanceof Error ? e.message : 'tool failed' }
      }
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(result),
      })
    }
  }
  return {
    answer:
      'I reached the tool-call limit before finishing. Try asking a more specific question.',
    tools: toolsUsed,
  }
}
