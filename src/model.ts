import { validateSnapshot } from './snapshot.js'

export const states = ['completed', 'partial', 'unlifted'] as const
export const symbolStates = ['named', 'raw'] as const
export type Kind = 'exe' | 'emi'
export type Symbols = Record<typeof symbolStates[number] | 'total', number>
export type Counts = Record<typeof states[number] | 'invalid' | 'total', number> & { symbols: Symbols }
export type Category = { id: string; label: string; color: string }
export type IndexedFunction = { address: number; status: 'exact' | 'partial' | 'unlifted' | 'invalid'; source: string | null }
export type Span = { start: number; end: number; category: string; detail: string; functions?: IndexedFunction[]; preview?: string }
export type Binary = { size: number; sha256: string; source: { id: string; sha256: string; offset: number }; spans: Span[] }
export type Target = Counts & { id: string; kind: Kind; archive: string; family: string; entry: string | null; binary: Binary }
export type Snapshot = { revision: string; published_at: string; targets: Target[]; binary_categories: Category[]; counts: Counts }
export const format = new Intl.NumberFormat('en-US').format
export const percent = (count: number, total: number) => total ? `${(100 * count / total).toFixed(1)}%` : '—'

export async function loadSnapshot(): Promise<Snapshot> {
  let payload: unknown
  if (import.meta.env.DEV && import.meta.env.VITE_TRANSPORT === 'ipc') {
    const response = await fetch('/ipc', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, channel: 'status' }),
    })
    const reply = await response.json()
    if (!response.ok || reply.version !== 1 || reply.channel !== 'status') throw new Error('Local progress data unavailable.')
    payload = reply.data
  } else {
    const response = await fetch('./status.json', { cache: 'no-cache' })
    if (!response.ok) throw new Error(`Snapshot request failed (${response.status}).`)
    payload = await response.json()
  }
  validateSnapshot(payload)
  return payload as Snapshot
}
