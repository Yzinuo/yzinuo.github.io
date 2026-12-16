import { createApp, h } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import Journal from './Journal.vue'
import { notes } from './data'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: Journal, props: { initialNotes: notes }, meta: { title: 'Zane Blog' } },
    { path: '/archives', component: Journal, props: { initialNotes: notes }, meta: { title: '文章归档 · Zane' } },
    { path: '/article/:id', component: () => import('./Reader.vue') },
    { path: '/about', component: () => import('@/views/about/index.vue'), meta: { title: '个人履历 · Zane' } },
    { path: '/:pathMatch(.*)*', component: () => import('./Reader.vue') },
  ],
  scrollBehavior(to, from, saved) {
    if (to.hash === '#journal')
      return { el: '#journal', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }
    if (to.path === from.path)
      return false
    return saved || { top: 0 }
  },
})
router.beforeEach(async (to, from) => {
  if (!from.matched.length || from.path === to.path || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return
  const veil = document.getElementById('veil')
  veil.className = 'wipe'
  await Promise.allSettled(veil.getAnimations().map(a => a.finished))
})
router.afterEach((to, from) => {
  if (to.path !== from.path) {
    document.getElementById('veil').className = from.matched.length ? 'lift' : ''
    document.title = to.meta.title || 'Zane Blog'
  }
})
createApp({
  render() {
    return h(RouterView, { key: this.$route.path })
  },
}).use(router).mount('#app')
