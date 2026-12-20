<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { format, hexAddress, type ApiEntry } from '../model'

const props = defineProps<{ entries: ApiEntry[]; targets: string[] }>()
const route = useRoute()
const router = useRouter()
const search = ref('')
const status = ref('')
const page = ref(1)
const pageSize = 40
const target = computed({
  get: () => String(route.query.target ?? ''),
  set: value => router.push({ name: 'api', query: { target: value || undefined } }),
})
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.entries.filter(fn => (!target.value || fn.target === target.value)
    && (!status.value || fn.status === status.value)
    && (!term || `${fn.name} ${fn.target}@${hexAddress(fn.address)}`.toLowerCase().includes(term)))
})
const pages = computed(() => Math.ceil(filtered.value.length / pageSize))
const rows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(filtered, () => { page.value = 1 })
</script>

<template>
  <section class="catalog" aria-label="API browser">
    <div class="catalog-filters">
      <label>Find a function<input v-model="search" type="search" placeholder="Name, address or target" /></label>
      <label>Target<select v-model="target"><option value="">All targets</option><option v-for="id in targets" :key="id" :value="id">{{ id }}</option></select></label>
      <label>Lift status<select v-model="status"><option value="">All statuses</option><option v-for="s in ['exact','partial','unlifted','invalid']" :key="s">{{ s }}</option></select></label>
    </div>
    <p role="status">{{ filtered.length ? `${format(filtered.length)} functions` : 'No functions match these filters.' }}</p>
    <ul class="function-list">
      <li v-for="fn in rows" :key="`${fn.target}@${fn.address}`">
        <RouterLink :to="{name:'api', query:{target:fn.target, address:hexAddress(fn.address)}}">
          <strong>{{ fn.name }}</strong><code>{{ fn.target }}@{{ hexAddress(fn.address) }}</code><span>{{ fn.status }}</span>
        </RouterLink>
      </li>
    </ul>
    <div v-if="pages > 1" class="pager">
      <button :disabled="page === 1" @click="page--">Previous</button>
      Page {{ page }} of {{ pages }}
      <button :disabled="page === pages" @click="page++">Next</button>
    </div>
  </section>
</template>
