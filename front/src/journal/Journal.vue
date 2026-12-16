<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Masthead from './Masthead.vue'
import Cover from './Cover.vue'

const blogBase = import.meta.env.BASE_URL
const pagesMode = import.meta.env.MODE === 'pages'
const github = 'https://github.com/' + (import.meta.env.VITE_JOURNAL_REPO || 'Yzinuo/yzinuo.github.io').split('/')[0]
const route = useRoute()
const router = useRouter()
const home = route.path === '/'
const props = defineProps({ initialNotes: Array })
const posts = ref(props.initialNotes || [])
const failed = ref(false)
const query = ref(String(route.query.q || ''))
const topic = ref(String(route.query.tag || ''))
const loading = ref(!props.initialNotes)
const topics = computed(() => [...new Set(posts.value.flatMap(p => p.tags))])
const results = computed(() => posts.value.filter(p =>
  (!topic.value || p.tags.includes(topic.value) || p.category === topic.value)
  && [p.title, p.content, p.category, ...p.tags].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()),
))
async function load() {
  if (props.initialNotes)
    return
  loading.value = true
  failed.value = false
  try {
    const { default: api } = await import('@/api')
    const rows = []
    let page = 1
    for (;;) {
      const { data } = await api.getArticles({ page_num: page++, page_size: 50 })
      rows.push(...data)
      if (data.length < 50)
        break
    }
    posts.value = rows.map(p => ({
      id: p.id, title: p.title, content: p.content, category: p.category?.name,
      date: p.created_at.slice(0, 10), tags: p.tags.map(t => t.name),
    }))
  }
  catch {
    failed.value = true
  }
  finally {
    loading.value = false
  }
}
function select(value) {
  topic.value = value
  router.replace({ query: { tag: value || undefined, q: query.value || undefined } })
}
function top() {
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
onMounted(load)
</script>

<template>
  <main class="zane">
    <Cover v-if="home" :count="posts.length" />
    <Masthead v-else />
    <section id="journal" class="library" :class="{ archive: !home }">
      <div class="journal-head">
        <div>
          <p class="kicker"><i /> ZANE / {{ home ? '博客文章' : '文章归档' }}</p>
          <h2>{{ home ? 'JOURNAL' : 'ARCHIVE' }}<sup>({{ String(results.length).padStart(2, '0') }})</sup></h2>
        </div>
        <label class="finder">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg>
          <input v-model="query" type="search" placeholder="搜索标题、正文、标签" aria-label="搜索文章" @change="select(topic)">
        </label>
      </div>
      <div class="subjects">
        <button v-for="tag in ['', ...topics]" :key="tag" :aria-pressed="topic === tag" @click="select(tag)">{{ tag || '全部' }}</button>
      </div>
      <p v-if="loading" role="status">正在加载文章…</p>
      <button v-else-if="failed" @click="load">文章未能加载，点击重试 ↻</button>
      <div v-else-if="!results.length" role="status">没有匹配的文章。<button @click="query = ''; select('')">清除筛选 ↗</button></div>
      <RouterLink v-for="(post, i) in results" :key="post.id" class="note-row" :to="'/article/' + post.id" :style="{ '--i': Math.min(i, 8) }">
        <time>{{ post.date.replaceAll('-', '.') }}</time>
        <h3>{{ post.title }}</h3>
        <span>{{ post.tags[0] || post.category }}</span>
        <b>↗</b>
      </RouterLink>
    </section>
    <footer class="end">
      <RouterLink to="/about">认识 Zane <span>↗</span></RouterLink>
      <a v-if="pagesMode" :href="blogBase + 'admin/'">写作后台 ↗</a>
      <a :href="github" rel="noopener" target="_blank">GITHUB ↗</a>
      <button @click="top">TOP ↑</button>
    </footer>
  </main>
</template>
