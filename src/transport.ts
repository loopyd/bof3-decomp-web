type Channel = 'status' | 'api' | 'calls'
type Query = { version: 1; channel: Channel; revision?: string }
type Reply = { version: 1; channel: Channel; data: unknown }

async function request(query: Query): Promise<Reply> {
  if (import.meta.env.MODE === 'desktop') {
    const { invoke } = await import('@tauri-apps/api/core')
    return invoke<Reply>('read_catalog', { request: query })
  }
  if (import.meta.env.DEV && import.meta.env.VITE_TRANSPORT === 'ipc') {
    const response = await fetch('/ipc', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(query),
    })
    const reply = await response.json()
    if (!response.ok) throw new Error(`Local ${query.channel} request failed: ${reply.error ?? response.status}`)
    return reply
  }
  const response = await fetch(`./${query.channel}.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`Failed to load ${query.channel} (${response.status}).`)
  return { version: 1, channel: query.channel, data: await response.json() }
}

export async function readCatalog(channel: Channel, revision?: string): Promise<unknown> {
  const reply = await request({ version: 1, channel, revision })
  if (reply.version !== 1 || reply.channel !== channel || !reply.data) throw new Error('Invalid catalog response.')
  return reply.data
}
