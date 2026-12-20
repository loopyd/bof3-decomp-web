<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import TargetCard from './TargetCard.vue'
import { format, hexAddress, type Snapshot } from '../model'

const props = defineProps<{ snapshot: Snapshot }>()
const route = useRoute()
const target = computed(() => props.snapshot.targets.find(t => t.id === route.query.id))
</script>

<template>
  <section class="reference" aria-labelledby="target-title">
    <RouterLink to="/targets">← Browse targets</RouterLink>
    <h1 id="target-title">{{ target?.id ?? 'Target not found' }}</h1>
    <template v-if="target">
      <TargetCard :target="target" :categories="snapshot.binary_categories" detail />
      <article class="detail">
        <h2>Original binary</h2>
        <dl>
          <dt>Disc source</dt><dd>{{ target.binary.source.id }}</dd>
          <dt>Source offset</dt><dd>{{ hexAddress(target.binary.source.offset) }}</dd>
          <dt>Size</dt><dd>{{ format(target.binary.size) }} bytes</dd>
          <dt>SHA-256</dt><dd><code>{{ target.binary.sha256 }}</code></dd>
          <dt>Source SHA-256</dt><dd><code>{{ target.binary.source.sha256 }}</code></dd>
          <dt>Invalid metadata</dt><dd>{{ target.invalid }}</dd>
        </dl>
        <RouterLink :to="{ name: 'api', query: { target: target.id } }">Browse {{ format(target.total) }} functions →</RouterLink>
      </article>
    </template>
    <p v-else role="alert">No indexed target matches this identifier.</p>
  </section>
</template>
