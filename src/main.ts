import { createApp } from 'vue'
import App from './App.vue'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import './theme.scss'
import './reference.scss'

import { createRouter, createWebHashHistory } from 'vue-router'
import TargetBrowser from './components/TargetBrowser.vue'
import TargetDetails from './components/TargetDetails.vue'
import ApiReference from './views/ApiReference.vue'
import OverviewPanel from './views/OverviewPanel.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'overview', component: OverviewPanel },
    { path: '/targets', name: 'targets', component: TargetBrowser },
    { path: '/target', name: 'target', component: TargetDetails },
    { path: '/api', name: 'api', component: ApiReference },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})
createApp(App).use(router).mount('#app')
