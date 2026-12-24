<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { Handle, MarkerType, Position, useVueFlow, VueFlow, type Edge, type Node } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import { graphlib, layout } from 'dagre'
import {
  format, functionTarget, hexAddress, loadCallGraph,
  type ApiEntry, type CallCatalog, type Snapshot,
} from '../model'

const props = defineProps<{ snapshot: Snapshot }>()
const { fitView } = useVueFlow()

const NODE_WIDTH = 232
const NODE_HEIGHT = 62
const NODE_LIMIT = 500

const catalog = shallowRef<CallCatalog>()
const entries = shallowRef<Map<string, ApiEntry>>()
const error = ref('')
const target = ref('')
const search = ref('')
const focus = ref('')
const showUnresolved = ref(false)

const targets = computed(() => {
  if (!catalog.value) return []
  const counts = new Map<string, number>()
  for (const edge of catalog.value.edges) {
    const id = functionTarget(edge.caller)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id)
})

const matches = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term || !entries.value) return []
  return [...entries.value.values()]
    .filter(fn => `${fn.name} ${fn.target}`.toLowerCase().includes(term))
    .slice(0, 12)
})

function statusClass(fn: ApiEntry | undefined) {
  if (!fn) return 'unknown'
  return fn.status === 'exact' ? 'completed' : fn.status === 'partial' ? 'partial' : 'unlifted'
}

const graph = computed(() => {
  if (!catalog.value || !entries.value) return { nodes: [] as Node[], edges: [] as Edge[], note: '' }
  const { edges: all, unresolved } = catalog.value
  const scoped = focus.value
    ? all.filter(edge => edge.caller === focus.value || edge.callee === focus.value)
    : target.value
      ? all.filter(edge => functionTarget(edge.caller) === target.value || functionTarget(edge.callee) === target.value)
      : []
  if (!scoped.length && !focus.value) return { nodes: [] as Node[], edges: [] as Edge[], note: 'Choose a target to draw its call graph.' }
  const ids = new Set<string>()
  if (focus.value) ids.add(focus.value)
  for (const edge of scoped) { ids.add(edge.caller); ids.add(edge.callee) }
  const externalRows: { caller: string; external: string }[] = []
  for (const row of unresolved) {
    if (row.external && ids.has(row.caller)) externalRows.push({ caller: row.caller, external: row.external })
  }
  const stubRows = showUnresolved.value
    ? unresolved.filter(row => !row.external && ids.has(row.caller))
    : []
  const merged = new Map<string, { source: string; target: string; count: number }>()
  for (const edge of scoped) {
    const key = `${edge.caller}\u0000${edge.callee}`
    const existing = merged.get(key)
    if (existing) existing.count += 1
    else merged.set(key, { source: edge.caller, target: edge.callee, count: 1 })
  }
  if (ids.size > NODE_LIMIT) {
    return {
      nodes: [], edges: [],
      note: `${format(ids.size)} functions connect through ${format(scoped.length)} calls here. Search for a function or pick a smaller target to draw it.`,
    }
  }
  const nodes: Node[] = [...ids].map(id => {
    const fn = entries.value!.get(id)
    const [targetId, address] = [functionTarget(id), parseInt(id.slice(id.indexOf('@') + 1), 16)]
    return {
      id,
      type: 'call',
      position: { x: 0, y: 0 },
      data: {
        name: fn?.name ?? id,
        label: `${targetId}@${hexAddress(address)}`,
        status: statusClass(fn),
        focused: id === focus.value,
      },
    }
  })
  const externalTotals = new Map<string, number>()
  const externalByCaller = new Map<string, number>()
  for (const row of externalRows) {
    externalTotals.set(row.external, (externalTotals.get(row.external) ?? 0) + 1)
    const key = `${row.caller}\u0000${row.external}`
    externalByCaller.set(key, (externalByCaller.get(key) ?? 0) + 1)
  }
  for (const [externalTarget, total] of externalTotals) {
    nodes.push({
      id: `external:${externalTarget}`,
      type: 'call',
      position: { x: 0, y: 0 },
      data: {
        name: externalTarget,
        label: `${format(total)} calls`,
        status: 'external',
      },
    })
  }
  const stubIds = new Map<string, string>()
  const edges: Edge[] = []
  for (const { source, target: callee, count } of merged.values()) {
    const cross = functionTarget(source) !== functionTarget(callee)
    edges.push({
      id: `${source}->${callee}`,
      source, target: callee,
      type: 'step',
      label: count > 1 ? `×${count}` : undefined,
      markerEnd: MarkerType.ArrowClosed,
      style: cross ? { stroke: 'var(--gold)' } : {},
    })
  }
  for (const [key, count] of externalByCaller) {
    const sep = key.indexOf('\u0000')
    const caller = key.slice(0, sep)
    const externalTarget = key.slice(sep + 1)
    edges.push({
      id: `${caller}->external:${externalTarget}`,
      source: caller,
      target: `external:${externalTarget}`,
      type: 'step',
      label: count > 1 ? `×${count}` : undefined,
      markerEnd: MarkerType.ArrowClosed,
      style: { stroke: 'var(--external)' },
    })
  }
  for (const row of stubRows) {
    const stub = `unresolved\u0000${row.caller}\u0000${row.address}`
    if (!stubIds.has(stub)) {
      stubIds.set(stub, stub)
      nodes.push({
        id: stub,
        type: 'call',
        position: { x: 0, y: 0 },
        data: {
          name: `unresolved ${hexAddress(row.address)}`,
          label: functionTarget(row.caller),
          status: 'stub',
        },
      })
    }
    edges.push({
      id: `${row.caller}->${stub}`,
      source: row.caller, target: stub,
      type: 'step',
      markerEnd: MarkerType.ArrowClosed,
      style: { stroke: 'var(--muted)', strokeDasharray: '4 4' },
    })
  }
  const engine = new graphlib.Graph()
  engine.setGraph({ rankdir: 'LR', nodesep: 30, ranksep: 72, marginx: 24, marginy: 24 })
  engine.setDefaultEdgeLabel(() => ({}))
  for (const node of nodes) engine.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  for (const edge of edges) engine.setEdge(edge.source, edge.target)
  layout(engine)
  for (const node of nodes) {
    const position = engine.node(node.id)
    node.position = { x: position.x - NODE_WIDTH / 2, y: position.y - NODE_HEIGHT / 2 }
  }
  const text = focus.value
    ? `Execution graph of ${focus.value}: ${format(nodes.length)} nodes, ${format(edges.length)} edges.`
    : `${format(nodes.length)} nodes and ${format(edges.length)} call relationships for ${target.value}.`
  return { nodes, edges, note: text }
})

function focusNode(id: string) {
  if (id.startsWith('external:')) {
    target.value = id.slice('external:'.length)
    focus.value = ''
    search.value = ''
  } else if (!id.startsWith('unresolved\u0000')) {
    focus.value = id
  }
}

watch(graph, async value => {
  if (!value.nodes.length) return
  await nextTick()
  fitView({ padding: 0.2 })
})

onMounted(async () => {
  try {
    const loaded = await loadCallGraph(props.snapshot)
    catalog.value = loaded.catalog
    entries.value = loaded.entries
    target.value = targets.value[0] ?? ''
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Call catalog unavailable.'
  }
})
</script>

<template>
  <section class="call-graph" aria-label="Function call graph">
    <div class="graph-controls">
      <label>Target
        <select v-model="target" :disabled="!!focus">
          <option value="">Choose a target…</option>
          <option v-for="id in targets" :key="id" :value="id">{{ id }}</option>
        </select>
      </label>
      <label>Find a function
        <input v-model="search" type="search" placeholder="Name or target" autocomplete="off">
      </label>
      <label class="graph-unresolved"><input v-model="showUnresolved" type="checkbox"> Unresolved calls</label>
      <button v-if="focus" type="button" @click="focus = ''">Back to target view</button>
    </div>
    <ul v-if="matches.length" class="graph-matches" aria-label="Matching functions">
      <li v-for="fn in matches" :key="`${fn.target}@${fn.address}`">
        <button type="button" @click="focus = `${fn.target}@${fn.address.toString(16).padStart(8, '0')}`; search = ''">
          <strong>{{ fn.name }}</strong><code>{{ fn.target }}@{{ hexAddress(fn.address) }}</code>
        </button>
      </li>
    </ul>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="!catalog" role="status">Loading call catalog…</p>
    <template v-else>
      <div class="graph-legend" aria-label="Graph legend">
        <span class="lg-item"><i class="lg-swatch completed" />Completed</span>
        <span class="lg-item"><i class="lg-swatch partial" />Partial</span>
        <span class="lg-item"><i class="lg-swatch unlifted" />Unlifted</span>
        <span class="lg-item"><i class="lg-swatch external" />External target</span>
        <span class="lg-sep" aria-hidden="true"></span>
        <span class="lg-item"><i class="lg-edge" />Call</span>
        <span class="lg-item"><i class="lg-edge cross" />Cross-overlay</span>
        <span class="lg-item"><i class="lg-edge dash" />Unresolved</span>
      </div>
      <p class="results-count" role="status">{{ graph.note }}</p>
      <p v-if="focus" class="results-count">Click a node to follow it; the focused function is outlined in gold.</p>
      <div class="graph-canvas">
        <VueFlow :nodes="graph.nodes" :edges="graph.edges" :default-viewport="{ zoom: 0.75 }" :min-zoom="0.05" :max-zoom="2" @node-click="({ node }) => focusNode(node.id)">
          <template #node-call="{ data }">
            <div class="graph-node" :class="[data.status, { focused: data.focused }]">
              <Handle type="target" :position="Position.Left" :connectable="false" />
              <strong>{{ data.name }}</strong>
              <code>{{ data.label }}</code>
              <Handle type="source" :position="Position.Right" :connectable="false" />
            </div>
          </template>
          <Background />
          <Controls />
        </VueFlow>
      </div>
    </template>
  </section>
</template>