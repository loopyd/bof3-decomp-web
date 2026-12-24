<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { format, loadApi, loadSnapshot, percent, states, type Snapshot } from './model'
import ProgressBar from './components/ProgressBar.vue'
import { useRoute } from 'vue-router'
const route = useRoute()

const repo = 'https://github.com/loopyd/bof3-decompilation'
const snapshot = shallowRef<Snapshot>()
const error = ref('')
const date = new Intl.DateTimeFormat('en-US', {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'})
onMounted(async () => {
  try {
    snapshot.value = await loadSnapshot()
    if (import.meta.env.MODE === 'desktop' && import.meta.env.VITE_DESKTOP_FEATURES === 'smoke') {
      const functions = await loadApi(snapshot.value)
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('verified', { targets: snapshot.value.targets.length, functions: functions.length })
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Snapshot unavailable.'
    if (import.meta.env.MODE === 'desktop' && import.meta.env.VITE_DESKTOP_FEATURES === 'smoke') {
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('verified', { targets: 0, functions: 0 })
    }
  }
})
</script>
<template>
  <div class="page-shell">
    <header class="masthead">
      <a class="project-mark" :href="repo" aria-label="Breath of Fire III decompilation repository">
        <span class="mark" aria-hidden="true">III</span><span>BOF3 <span class="muted">/ decompilation</span></span>
      </a>
      <nav class="site-nav" aria-label="Website"><RouterLink to="/">Overview</RouterLink><RouterLink to="/targets">Targets</RouterLink><RouterLink to="/api">API reference</RouterLink></nav>
      <a class="repo-link" :href="repo">View source code <span aria-hidden="true">↗</span></a>
    </header>
    <main>
      <section v-if="route.name === 'overview'" class="hero" aria-labelledby="page-title">
        <div class="hero-copy">
          <p class="eyebrow"><span class="small-rule" /> A PlayStation reconstruction project</p>
          <h1 id="page-title">Piece by piece.<br><em>Back to the source.</em></h1>
          <p class="intro">Reconstructing Breath of Fire III as matching C.<br>Follow the progress across executables and EMI overlays.</p>
          <div class="snapshot-line"><span class="signal" aria-hidden="true" /><span id="snapshot-label">
            <template v-if="snapshot">Index snapshot · {{ date.format(new Date(snapshot.published_at)) }} UTC · <a :href="`${repo}/commit/${snapshot.revision}`">{{ snapshot.revision.slice(0, 7) }}</a></template>
            <template v-else>{{ error ? 'Reverse-index snapshot unavailable' : 'Loading reverse-index snapshot…' }}</template>
          </span></div>
        </div>
        <div class="hero-art"><div class="seal" aria-hidden="true">III</div><img src="/bof3-logo.webp" width="377" height="197" alt="Breath of Fire III" fetchpriority="high"></div>
      </section>
      <div v-if="error" id="error" class="error" role="alert">Progress is unavailable. {{ error }} Try reloading the page.</div>
      <section v-if="snapshot" id="dashboard" aria-label="Decompilation progress">
        <template v-if="route.name === 'overview'">
        <div class="section-heading"><p class="eyebrow">The reconstruction so far</p></div>
        <div class="overview">
          <div class="overview-main"><span class="overview-label">Indexed functions completed</span><div class="completion"><strong id="overall-percent">{{ percent(snapshot.counts.completed, snapshot.counts.total) }}</strong><span id="overall-fraction">{{ format(snapshot.counts.completed) }} of {{ format(snapshot.counts.total) }} functions</span></div><div id="overall-bar"><ProgressBar :counts="snapshot.counts" /></div></div>
          <div id="overview-stats" class="overview-stats">
            <div v-for="state in states" :key="state" class="stat"><span class="stat-label"><i :class="state" />{{ state[0].toUpperCase() + state.slice(1) }}</span><strong>{{ format(snapshot.counts[state]) }}</strong><small>{{ percent(snapshot.counts[state], snapshot.counts.total) }}</small></div>
          </div>
        </div>
        </template>
        <h1 v-if="route.name === 'targets'" class="browser-title">Target browser</h1>
        <RouterView v-slot="{ Component }"><KeepAlive include="TargetBrowser"><component :is="Component" :snapshot="snapshot" /></KeepAlive></RouterView>
      </section>
      <p v-else-if="!error && route.name !== 'overview'" role="status">Loading target data…</p>
      <aside v-if="route.name === 'overview'" class="evidence-note"><span class="note-symbol" aria-hidden="true">i</span><div>
        <h2>What these numbers mean</h2>
        <p>Progress counts target-qualified functions in the reverse index, not bytes or whole-game coverage. Completed means indexed <code>exact</code> status. Partial means an indexed lift with work remaining. Unlifted includes invalid lift metadata, which receives no progress credit. These declarations do not establish a fresh native build or runtime acceptance. Cards omit function or symbol metrics when their count is zero.</p>
        <p>Symbols count indexed function and data map entries inside each target's payload address range. Each address counts once; aliases and external map bindings are excluded. Raw address labels match the naming tool's <code>func_</code> and <code>D_</code> patterns. Named counts all remaining spellings; it does not prove semantic correctness or complete symbol discovery.</p>
        <p v-if="snapshot" id="invalid-note">{{ format(snapshot.counts.invalid) }} functions have invalid lift metadata and are included in unlifted. The target browser on the Targets page lists every target with its completion percentage.</p>
      </div></aside>
    </main>
    <footer><div><span class="footer-name">Breath of Fire III</span><span>Community decompilation project</span></div><p>Breath of Fire III and its logo © Capcom.<br>This community project is not affiliated with Capcom.</p><a id="snapshot-link" href="status.json">Snapshot data <span aria-hidden="true">↗</span></a></footer>
  </div>
</template>
