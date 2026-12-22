<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import go from 'highlight.js/lib/languages/go'
import sql from 'highlight.js/lib/languages/sql'
import bash from 'highlight.js/lib/languages/bash'
import 'highlight.js/styles/a11y-dark.css'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { notes } from './data'
import Masthead from './Masthead.vue'
import { sanitizeHtml } from '@/utils/sanitize'
import { enhanceCodeBlocks } from '@/utils/codeBlock'

const route = useRoute()
const index = notes.findIndex(p => p.id === Number(route.params.id))
const post = notes[index]
const next = notes[(index + 1) % notes.length]
const body = ref(null)
const math = []
const md = new Marked({
  extensions: [{
    name: 'formula',
    level: 'inline',
    start: src => src.indexOf('$'),
    tokenizer(src) {
      const match = /^(\${1,2})([^$]+?)\1/.exec(src)
      if (match)
        return { type: 'formula', raw: match[0], tex: match[2], display: match[1].length === 2 }
    },
    renderer(token) {
      math.push(token)
      return '<code class="note-formula"></code>'
    },
  }],
})
const html = post ? sanitizeHtml(md.parse(post.content.replace(/^# (.+)\r?\n/, (line, title) => title.trim() === post.title ? '' : line))).replaceAll('src="notes/', 'loading="lazy" src="' + import.meta.env.BASE_URL + 'notes/') : ''
if (post)
  document.title = post.title + ' · Zane'
onMounted(() => {
  if (!body.value)
    return
  body.value.querySelectorAll('.note-formula').forEach((el, i) => {
    if (math[i])
      katex.render(math[i].tex, el, { displayMode: math[i].display, throwOnError: false })
  })
  for (const [name, language] of Object.entries({ go, sql, bash }))
    hljs.registerLanguage(name, language)
  body.value.querySelectorAll('pre code[class*="language-"]').forEach(el => hljs.highlightElement(el))
  enhanceCodeBlocks(body.value)
})
</script>

<template>
  <main class="zane">
    <Masthead />
    <article v-if="post" class="reader">
      <RouterLink to="/archives" class="kicker">↖ 文章归档</RouterLink>
      <h1>{{ post.title }}</h1>
      <div class="meta">
        <time>{{ post.date }}</time>
        <RouterLink :to="{ path: '/archives', query: { category: post.category } }">{{ post.category }}</RouterLink>
        <RouterLink v-for="tag in post.tags" :key="tag" :to="{ path: '/archives', query: { tag } }"># {{ tag }}</RouterLink>
      </div>
      <div ref="body" class="prose max-w-none" v-html="html" />
      <RouterLink class="next-note" :to="'/article/' + next.id">下一篇 ↗<strong>{{ next.title }}</strong></RouterLink>
      <div class="read-progress" />
    </article>
    <div v-else class="reader"><h1>没有找到这篇文章</h1><RouterLink to="/archives">返回归档 ↗</RouterLink></div>
  </main>
</template>
