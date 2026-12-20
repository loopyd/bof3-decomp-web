<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import ApiBrowser from '../components/ApiBrowser.vue'
import { hexAddress, loadApi, type ApiEntry, type Snapshot } from '../model'

const props = defineProps<{ snapshot: Snapshot }>()
const route = useRoute()
const functions = shallowRef<ApiEntry[]>()
const error = ref('')
const ids = computed(() => props.snapshot.targets.map(t => t.id))
const owner = computed(() => props.snapshot.targets.find(t => t.id === route.query.target))
const selected = computed(() => functions.value?.find(fn => fn.target === route.query.target
  && hexAddress(fn.address) === route.query.address))
const source = computed(() => {
  const fn = selected.value
  if (!fn) return null
  for (const span of owner.value?.binary.spans ?? []) {
    const entry = span.functions?.find(entry => entry.address === fn.address)
    if (entry?.source) return entry.source
  }
  return null
})
async function refresh() {
  error.value = ''
  try { functions.value = await loadApi(props.snapshot) }
  catch (cause) { error.value = cause instanceof Error ? cause.message : 'Cannot read the API catalog.' }
}
onMounted(refresh)
</script>

<template>
  <section class="reference" aria-labelledby="api-title">
    <p class="eyebrow">Reverse index</p>
    <h1 id="api-title">API reference</h1>
    <p class="muted">Functions are identified by target and address. An analyzer label is not proof of behavior.</p>
    <div v-if="error" class="error" role="alert">{{ error }} <button @click="refresh">Try again</button></div>
    <p v-else-if="!functions" role="status">Loading functions…</p>
    <template v-else>
      <p v-if="route.query.target && !owner" role="alert">Unknown target. <RouterLink to="/api">Show all targets</RouterLink></p>
      <article v-else-if="selected" class="detail" aria-label="Function details">
        <h2>{{ selected.name }}</h2>
        <RouterLink :to="{ name: 'target', query: { id: selected.target } }">{{ selected.target }} ↗</RouterLink>
        <dl>
          <dt>Address</dt><dd>{{ hexAddress(selected.address) }}</dd>
          <dt>Size</dt><dd>{{ selected.size }} bytes</dd>
          <dt>Instructions</dt><dd>{{ selected.instructions }}</dd>
          <dt>Boundary</dt><dd>{{ selected.reviewed ? 'Reviewed' : 'Analyzer only' }}</dd>
          <dt>Lift status</dt><dd>{{ selected.status }}</dd>
        </dl>
        <a v-if="source" :href="source">View C source ↗</a>
      </article>
      <p v-else-if="route.query.address" role="alert">Function not found for this target and address.</p>
      <ApiBrowser :entries="functions" :targets="ids" />
    </template>
  </section>
</template>
