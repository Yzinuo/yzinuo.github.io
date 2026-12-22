<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Masthead from './Masthead.vue'
import Cover from './Cover.vue'
import { filterArchive } from './archive'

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
const loading = ref(!props.initialNotes)
const archive = computed(() => filterArchive(posts.value, {
  category: String(route.query.category || ''),
  tag: String(route.query.tag || ''),
  search: query.value,
}))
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
function select(category, tag) {
  router.replace({ query: { category: category || undefined, tag: tag || undefined, q: query.value || undefined } })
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
          <h2>{{ home ? 'JOURNAL' : 'ARCHIVE' }}<sup>({{ String(archive.results.length).padStart(2, '0') }})</sup></h2>
        </div>
        <label class="finder">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg>
          <input v-model="query" type="search" placeholder="搜索标题、正文、分类、标签" aria-label="搜索文章" @change="select(archive.category, archive.tag)">
        </label>
      </div>
      <div class="archive-filters">
        <div class="subjects" role="group" aria-label="分类">
          <span>分类</span>
          <button v-for="category in ['', ...archive.categories]" :key="category" :aria-pressed="archive.category === category" @click="select(category)">
            {{ category || '全部' }}
          </button>
        </div>
        <div v-if="archive.tags.length || archive.tag" class="subjects" role="group" aria-label="标签">
          <span>标签</span>
          <button v-for="tag in ['', ...archive.tags]" :key="tag" :aria-pressed="archive.tag === tag" @click="select(archive.category, tag)">
            {{ tag || '全部' }}
          </button>
        </div>
      </div>
      <p v-if="loading" role="status">正在加载文章…</p>
      <button v-else-if="failed" @click="load">文章未能加载，点击重试 ↻</button>
      <div v-else-if="!archive.results.length" role="status">没有匹配的文章。<button @click="query = ''; select()">清除筛选 ↗</button></div>
      <RouterLink v-for="(post, i) in archive.results" :key="post.id" class="note-row" :to="'/article/' + post.id" :style="{ '--i': Math.min(i, 8) }">
        <time>{{ post.date.replaceAll('-', '.') }}</time>
        <h3>{{ post.title }}</h3>
        <span>{{ [post.category, post.tags[0]].filter(Boolean).join(' · ') }}</span>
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
