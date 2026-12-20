<script setup lang="ts">
import { percent, type Target, type Category } from '../model'
import BinaryViewer from './BinaryViewer.vue'
import ProgressBar from './ProgressBar.vue'

defineProps<{ target: Target; categories: Category[]; detail?: boolean }>()
</script>
<template>
  <article :class="target.kind === 'exe' ? 'executable' : 'target-card'">
    <div v-if="target.kind === 'exe'" class="target-heading">
      <div class="target-identity">
        <span class="target-icon">EXE</span>
        <div><h2 class="target-title">{{ target.archive.replace(/_(\d{3})_(\d{2})$/, '_$1.$2').toUpperCase() }}</h2><p class="target-path">{{ target.id }}</p></div>
      </div>
      <div v-if="target.total" class="target-percent">{{ percent(target.completed, target.total) }}<small>completed</small></div>
    </div>
    <template v-else>
      <div class="card-top"><h3 class="target-title">{{ target.archive.toUpperCase() }}.EMI</h3><span class="entry">#{{ target.entry }}</span></div>
      <p class="target-path">{{ target.id }}</p>
    </template>
    <template v-if="target.total">
      <div class="metric-label decomp-label">Decompilation <span v-if="target.kind === 'emi'">{{ percent(target.completed, target.total) }}</span></div>
      <ProgressBar :counts="target" show-counts />
    </template>
    <div v-if="target.symbols.total" class="symbol-progress">
      <div class="metric-label"><span>Symbols</span><span>{{ percent(target.symbols.named, target.symbols.total) }} named</span></div>
      <ProgressBar :counts="target.symbols" show-counts />
    </div>
    <RouterLink v-if="!detail" class="details-link" :to="{name: 'target', query: { id: target.id }}">Target details →</RouterLink>
    <BinaryViewer :target="target" :categories="categories" />
  </article>
</template>
