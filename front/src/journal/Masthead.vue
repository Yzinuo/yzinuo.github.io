<script setup>
import { nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const github = 'https://github.com/' + (import.meta.env.VITE_JOURNAL_REPO || 'Yzinuo/yzinuo.github.io').split('/')[0]
const menu = ref(null)
const route = useRoute()
const router = useRouter()
const pages = import.meta.env.MODE === 'pages'
const links = [
  ['/', 'Home', '首页'],
  ['/archives', 'Journal', '文章归档'],
  ['/about', 'About', '个人履历'],
  ...pages ? [] : [['/links', 'Links', '友链'], ['/message', 'Message', '留言'], ['/albums', 'Album', '相册']],
]
function openMenu() {
  menu.value.showModal()
  nextTick(() => menu.value.querySelector('a')?.focus())
}
function journal() {
  if (route.path === '/' || route.path.replace(/\/$/, '') === '/archives') {
    if (route.path !== '/') {
      document.querySelector('.finder input').focus()
      return
    }
    document.getElementById('journal').scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  else {
    router.push('/archives')
  }
}
</script>

<template>
  <header class="mast">
    <RouterLink class="logotype" to="/" aria-label="Zane Blog 首页">
      <span>ZANE</span><strong>BLOG</strong>
    </RouterLink>
    <RouterLink to="/" class="monogram" aria-label="Zane">
      <img src="/z.svg" alt="">
    </RouterLink>
    <div class="controls">
      <RouterLink class="meet" to="/about">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2 22 7.5V17L12 22 2 17V7.5L12 2ZM2 7.5l10 5 10-5M12 12.5V22"/>
        </svg>
        <span>了解 Zane</span>
      </RouterLink>
      <button class="read" aria-label="阅读文章" @click="journal">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 4c4-1 7 0 10 2 3-2 6-3 10-2v15q-6-1.5-10 1-4-2.5-10-1zM12 6v14" />
        </svg>
        <span>NOTES</span>
      </button>
      <button class="menu-trigger" aria-label="打开菜单" @click="openMenu"><i /><i /></button>
    </div>
    <dialog ref="menu" class="overlay" aria-label="导航菜单">
      <button class="close-menu" aria-label="关闭菜单" @click="menu.close()">×</button>
      <nav>
        <RouterLink v-for="([path, en, cn], i) in links" :key="path" :to="path" :style="{ '--i': i }" @click="menu.close()">
          <small>0{{ i + 1 }}</small><span>{{ en }}</span><b>{{ cn }}</b> ↗
        </RouterLink>
      </nav>
      <a :href="github" target="_blank" rel="noopener">GITHUB ↗</a>
    </dialog>
  </header>
</template>
