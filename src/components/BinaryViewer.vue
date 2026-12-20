<script setup lang="ts">
import { ref, watchPostEffect } from 'vue'
import type { Target, Category } from '../model'
import { BinaryDiagram } from '../diagram.js'

const props = defineProps<{ target: Target; categories: Category[] }>()
const host = ref<HTMLDivElement>()
watchPostEffect(onCleanup => {
  if (!host.value) return
  const diagram = new BinaryDiagram(host.value, props.target.binary, props.categories, props.target.id)
  diagram.mount()
  onCleanup(() => diagram.dispose())
})
</script>

<template>
  <div ref="host" class="binary-diagram" />
</template>
