<script setup lang="ts">
import { computed } from 'vue'
import { format, percent, states, symbolStates, type Counts, type Symbols } from '../model'
const props = defineProps<{ counts: Counts | Symbols; showCounts?: boolean }>()
const segments = computed(() => {
  const data = props.counts
  const keys = 'named' in data ? symbolStates : states
  return keys.map(key => {
    const count = Number(Reflect.get(data, key))
    return { key, count, width: data.total ? count * 100 / data.total : 0 }
  })
})
const label = computed(() => {
  const noun = 'named' in props.counts ? 'symbols' : 'functions'
  if (!props.counts.total) return `No indexed ${noun}`
  return `Indexed ${noun}: ` + segments.value.map(s => `${format(s.count)} ${s.key}, ${percent(s.count, props.counts.total)}`).join('; ')
})
</script>
<template>
  <div class="bar" role="img" :aria-label="label">
    <span v-for="item in segments" :key="item.key" :class="item.key" :style="{ width: `${item.width}%` }" />
  </div>
  <div v-if="showCounts" class="target-counts">
    <span v-for="item in segments" :key="item.key"><i :class="item.key" /><strong>{{ format(item.count) }}</strong> {{ item.key }}</span>
  </div>
</template>
