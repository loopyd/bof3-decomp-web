import { readCatalog } from './transport'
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
export const hexAddress = (value: number) => `0x${value.toString(16).toUpperCase().padStart(8, '0')}`
export const format = new Intl.NumberFormat('en-US').format
export const percent = (count: number, total: number) => total ? `${(100 * count / total).toFixed(1)}%` : '—'

export async function loadSnapshot(): Promise<Snapshot> {
  const payload = await readCatalog('status')
  validateSnapshot(payload)
  return payload as Snapshot
}

export type ApiEntry = Pick<IndexedFunction, 'address' | 'status'> & {
  target: string; name: string; size: number; reviewed: 0 | 1; instructions: number
}

export async function loadApi(snapshot: Snapshot): Promise<ApiEntry[]> {
  const payload = await readCatalog('api', snapshot.revision) as { schema: string; revision: string; functions: ApiEntry[] }
  if (payload.schema !== 'bof3.api/v1' || payload.revision !== snapshot.revision) throw new Error('Stale API catalog. Refresh the export.')
  if (!Array.isArray(payload.functions) || payload.functions.length !== snapshot.counts.total) throw new Error('Incomplete API catalog.')
  const totals = new Map(snapshot.targets.map(t => [t.id, t.total]))
  const seen = new Set<string>()
  for (const fn of payload.functions) {
    const id = `${fn.target}@${fn.address}`
    const remaining = totals.get(fn.target)
    if (!remaining || seen.has(id) || typeof fn.name !== 'string' || !fn.name
      || !Number.isSafeInteger(fn.address) || fn.address < 0 || fn.address > 0xffffffff
      || !Number.isSafeInteger(fn.size) || fn.size < 0 || !Number.isSafeInteger(fn.instructions) || fn.instructions < 0
      || ![0, 1].includes(fn.reviewed) || !['exact', 'partial', 'invalid', 'unlifted'].includes(fn.status)) {
      throw new Error('Invalid API entry.')
    }
    seen.add(id)
    totals.set(fn.target, remaining - 1)
  }
  return payload.functions
}

export type CallEdge = { caller: string; callee: string; callsite: number }
export type UnresolvedCall = { caller: string; address: number; external?: string }
export type CallCatalog = { edges: CallEdge[]; unresolved: UnresolvedCall[] }

export async function loadCalls(snapshot: Snapshot): Promise<CallCatalog> {
  const payload = await readCatalog('calls', snapshot.revision) as {
    schema?: string; revision?: string; edges?: CallEdge[]; unresolved?: UnresolvedCall[]
  }
  if (payload.schema !== 'bof3.calls/v1' || payload.revision !== snapshot.revision) throw new Error('Stale call catalog. Refresh the export.')
  if (!Array.isArray(payload.edges) || !Array.isArray(payload.unresolved)) throw new Error('Invalid call catalog.')
  return { edges: payload.edges, unresolved: payload.unresolved }
}

let callCache: { revision: string; catalog: CallCatalog; entries: Map<string, ApiEntry> } | undefined
export async function loadCallGraph(snapshot: Snapshot): Promise<{ catalog: CallCatalog; entries: Map<string, ApiEntry> }> {
  if (callCache?.revision === snapshot.revision) return { catalog: callCache.catalog, entries: callCache.entries }
  const [catalog, api] = await Promise.all([loadCalls(snapshot), loadApi(snapshot)])
  const entries = new Map(api.map(fn => [`${fn.target}@${fn.address.toString(16).padStart(8, '0')}`, fn]))
  callCache = { revision: snapshot.revision, catalog, entries }
  return { catalog, entries }
}

export const functionTarget = (id: string) => id.slice(0, id.indexOf('@'))
