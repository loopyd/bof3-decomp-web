<script setup lang="ts">
import { computed, nextTick, reactive, ref } from 'vue'
import { format, type Kind, type Snapshot, type Target } from '../model'
import TargetCard from './TargetCard.vue'

const props = defineProps<{ snapshot: Snapshot }>()
const tabs = { exe: 'Executables', emi: 'EMI overlays' }
const kind = ref<Kind>('exe')
const search = ref('')
const family = ref('')
const expanded = reactive(new Set<string>())
const families = computed(() => [...new Set(props.snapshot.targets.filter(t => t.kind === 'emi').map(t => t.family))])
const selected = computed(() => {
  const query = search.value.trim().toLowerCase()
  return props.snapshot.targets.filter(t => t.kind === kind.value && t.id.toLowerCase().includes(query)
    && (kind.value === 'exe' || !family.value || t.family === family.value))
})
const groups = computed(() => {
  const result = new Map<string, Target[]>()
  for (const target of selected.value) {
    const members = result.get(target.family) ?? []
    members.push(target)
    result.set(target.family, members)
  }
  return result
})
function navigate(event: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  kind.value = event.key === 'Home' ? 'exe' : event.key === 'End' ? 'emi' : kind.value === 'exe' ? 'emi' : 'exe'
  nextTick(() => document.getElementById(`tab-${kind.value}`)?.focus())
}
</script>
<template>
  <div class="browser-heading">
    <div class="tabs" role="tablist" aria-label="Target type" @keydown="navigate">
      <button v-for="(label, key) in tabs" :id="`tab-${key}`" :key="key" type="button" role="tab"
        :aria-selected="kind === key" :aria-controls="`panel-${key}`" :tabindex="kind === key ? 0 : -1" @click="kind = key">
        {{ label }} <span :id="`${key}-count`">{{ snapshot.targets.filter(t => t.kind === key).length }}</span>
      </button>
    </div>
    <div class="filters">
      <label class="search"><span class="sr-only">Search targets</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="search" v-model="search" type="search" placeholder="Find a target…" autocomplete="off"></label>
      <label id="family-label" :hidden="kind !== 'emi'"><span class="sr-only">Filter EMI family</span><select id="family" v-model="family"><option value="">All families</option><option v-for="name in families" :key="name" :value="name">{{ name.toUpperCase() }}</option></select></label>
    </div>
  </div>
  <div id="results-count" class="results-count" role="status" aria-live="polite">{{ format(selected.length) }} {{ kind === 'exe' ? 'executable' : 'EMI' }} targets · {{ format(selected.reduce((sum, t) => sum + t.total, 0)) }} indexed functions</div>
  <section id="panel-exe" role="tabpanel" aria-labelledby="tab-exe" tabindex="0" :hidden="kind !== 'exe'">
    <template v-if="kind === 'exe'"><TargetCard v-for="t in selected" :key="t.id" :target="t" :categories="snapshot.binary_categories" /></template>
  </section>
  <section id="panel-emi" role="tabpanel" aria-labelledby="tab-emi" tabindex="0" :hidden="kind !== 'emi'">
    <template v-if="kind === 'emi'">
      <section v-for="[name, members] in groups" :key="name" class="family-group">
        <h2 class="family-heading"><button type="button" :aria-controls="`emi-family-${name}`" :aria-expanded="expanded.has(name)" @click="expanded.has(name) ? expanded.delete(name) : expanded.add(name)">
          <span class="family-name">{{ name.toUpperCase() }}</span><span class="family-count">{{ members.length }} targets</span>
        </button></h2>
        <div :id="`emi-family-${name}`" class="card-grid" :hidden="!expanded.has(name)">
          <template v-if="expanded.has(name)"><TargetCard v-for="t in members" :key="t.id" :target="t" :categories="snapshot.binary_categories" /></template>
        </div>
      </section>
    </template>
  </section>
  <p v-if="!selected.length" id="empty" class="empty">No targets match these filters.</p>
</template>
