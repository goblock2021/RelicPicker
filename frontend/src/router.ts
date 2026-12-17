import { createMemoryHistory, createRouter } from 'vue-router'
import BuilderView from '@/views/BuilderView.vue'

export const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'builder', component: BuilderView },
    { path: '/box', name: 'box', component: () => import('@/views/BoxView.vue') },
    { path: '/workshop', name: 'workshop', component: () => import('@/views/WorkshopView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
