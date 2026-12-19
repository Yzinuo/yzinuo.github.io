<script setup>
import { computed, onMounted, ref, toRaw, watch } from 'vue'
import { MdEditor } from 'md-editor-v3'
import 'md-editor-v3/lib/style.css'
import { sanitizeHtml } from '../../front/src/utils/sanitize.js'
import { serializePost, validatePost } from '../../front/src/journal/format.js'
import { github, project, repository } from './github.js'
import { draftStore } from './drafts.js'
import { clipboardImages, imagePath, readImage } from './images.js'

const [owner, repo] = repository.split('/')
const tokenURL = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'Zane Journal', target_name: owner, contents: 'write', expires_in: '30',
})
const catalog = ref([])
const drafts = ref([])
const tab = ref('线上文章')
const query = ref('')
const user = ref('')
const busy = ref(false)
const loading = ref(true)
const mode = ref(innerWidth < 900 ? '写作' : '分栏')
const message = ref('')
const error = ref('')
const saved = ref('')
const link = ref('')
const editor = ref(null)
const auth = ref(null)
const input = ref(null)
const picker = ref(null)
const sidebar = ref(false)
const pending = ref(false)
const saving = ref(false)
const uploadNow = ref(false)
const processingImages = ref(0)
const locked = computed(() => busy.value || processingImages.value > 0)
const form = ref(blank())
let uploads = Promise.resolve()
let publishedPreviews = {}
let client
let timer
let revision = 0
let poll
const resumePublish = ref(false)
const list = computed(() => (tab.value === '本地草稿' ? drafts.value : catalog.value)
  .filter(p => (p.title + ' ' + p.category).toLowerCase().includes(query.value.trim().toLowerCase())))
const categories = computed(() => [...new Set(catalog.value.map(n => n.category))])
const articleURL = computed(() => '../article/' + form.value.id + '/')

function blank() {
  const today = new Date()
  return {
    key: crypto.randomUUID(), id: null, title: '', category: '', content: '', tagsText: '', cover: '',
    date: new Date(+today - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10), assets: {},
  }
}
function current() {
  return { ...toRaw(form.value), title: form.value.title.trim(), category: form.value.category.trim(),
    tags: [...new Set(form.value.tagsText.split(/[,，]/).map(t => t.trim()).filter(Boolean))] }
}
function warn(e) {
  error.value = e.message || '操作未完成，请重试。'
}
async function loadCatalog() {
  const response = await fetch('../journal.json', { cache: 'no-store' })
  if (!response.ok)
    throw new Error('暂时无法加载文章列表，请刷新重试。')
  catalog.value = await response.json()
}
onMounted(async () => {
  try {
    drafts.value = (await draftStore('getAll')).sort((a, b) => b.updated - a.updated)
  }
  catch {
    error.value = '浏览器无法使用本地存储，请下载草稿备份。'
  }
  try {
    await loadCatalog()
  }
  catch (e) { warn(e) }
  finally { loading.value = false }
})
function changed() {
  revision++
  pending.value = true
  saved.value = '正在编辑'
  clearTimeout(timer)
  timer = setTimeout(save, 600)
}
watch(form, changed, { deep: true, flush: 'sync' })
async function save() {
  clearTimeout(timer)
  if (!pending.value)
    return true
  const snapshot = structuredClone(toRaw(form.value))
  const version = revision
  snapshot.updated = Date.now()
  saving.value = true
  try {
    await draftStore('put', snapshot)
    drafts.value = [snapshot, ...drafts.value.filter(d => d.key !== snapshot.key)]
    if (version === revision) {
      pending.value = false
      saved.value = '已保存到本机 ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
    return true
  }
  catch {
    error.value = '草稿保存失败，请保持此页面打开并下载备份。'
    return false
  }
  finally { saving.value = false }
}
window.addEventListener('beforeunload', (e) => {
  if (pending.value || locked.value) {
    e.preventDefault()
    e.returnValue = ''
  }
})
function reset(item) {
  form.value = item
  clearTimeout(timer)
  pending.value = false
  error.value = message.value = link.value = saved.value = ''
  sidebar.value = false
}
async function open(item) {
  if (locked.value || !await save())
    return
  clearTimeout(poll)
  if (!item)
    reset(blank())
  else if (item.key)
    reset(structuredClone(toRaw(item)))
  else {
    const copy = drafts.value.find(d => d.id === item.id)
    if (copy && confirm('该文章有本机草稿。确定继续编辑草稿，取消则查看已发布版本。'))
      reset(structuredClone(toRaw(copy)))
    else
      reset({ ...blank(), ...item, tagsText: item.tags.join('，') })
  }
}
async function discard(item) {
  if (locked.value || !confirm('仅删除这份本机草稿？已发布的文章不会改变。'))
    return
  if (form.value.key === item.key)
    reset(blank())
  await draftStore('delete', item.key)
  drafts.value = drafts.value.filter(d => d.key !== item.key)
}
function login(publishAfter = false) {
  resumePublish.value = publishAfter
  uploadNow.value = true
  error.value = ''
  auth.value.showModal()
  input.value.focus()
}
async function connect() {
  const secret = input.value.value.trim()
  input.value.value = ''
  if (!secret.startsWith('github_pat_')) {
    error.value = '请使用 GitHub 细粒度个人访问令牌。'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const session = github(secret)
    user.value = await session.connect()
    client = session
    auth.value.close()
    message.value = '已连接 ' + user.value
  }
  catch (e) { warn(e) }
  finally { busy.value = false }
  if (client && resumePublish.value)
    await publish()
}
function disconnect() {
  client = undefined
  uploadNow.value = false
  user.value = ''
  message.value = '已断开连接。本机草稿仍保留。'
}
window.addEventListener('pagehide', disconnect)
function format(before, after = '', fallback = '文字') {
  editor.value?.insert(selected => ({
    targetValue: before + (selected || fallback) + after,
    select: false, deviationStart: 0, deviationEnd: 0,
  }))
}
function preview(html) {
  const template = document.createElement('template')
  template.innerHTML = sanitizeHtml(html)
  for (const img of template.content.querySelectorAll('img')) {
    const src = img.getAttribute('src')
    if (src?.startsWith('notes/'))
      img.src = form.value.assets[src] || publishedPreviews[src] || `../${src}`
    else
      img.removeAttribute('src')
  }
  for (const a of template.content.querySelectorAll('a')) {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  return template.innerHTML
}
function pasteImages(event) {
  const files = clipboardImages(event.clipboardData)
  if (!files.length)
    return
  // Handle the image once, before CodeMirror's own paste handler.
  event.preventDefault()
  event.stopPropagation()
  addImages(files)
}
async function addImages(inputFiles) {
  const files = Array.from(inputFiles)
  if (busy.value || !files.length)
    return
  const session = uploadNow.value && client
  const draft = form.value
  processingImages.value++
  try {
    const paths = files.map(imagePath)
    const batch = {}
    for (const [index, file] of files.entries())
      batch[paths[index]] = await readImage(file)
    if (draft !== form.value || busy.value)
      return
    Object.assign(draft.assets, batch)
    editor.value.insert(() => ({
      targetValue: paths.map(path => `![配图](${path})\n`).join(''),
      select: false,
      deviationStart: 0,
      deviationEnd: 0,
    }))
    if (!await save() || !session || client !== session)
      return

    // Read main after earlier uploads have committed, even for rapid consecutive pastes.
    uploads = uploads.then(async () => {
      if (session !== client)
        return
      await session.uploadImages(batch)
      message.value = '图片已保存到 GitHub，正文仍是草稿。'
    }).catch((e) => {
      error.value = `图片已存本机，未能确认上传，发布时会重试。${e.message}`
    })
    await uploads
  }
  catch (e) { warn(e) }
  finally {
    processingImages.value--
    picker.value.value = ''
  }
}
function download() {
  let text
  try { text = serializePost(current()) }
  catch { text = form.value.content }
  for (const [name, data] of Object.entries(form.value.assets))
    text = text.replaceAll(name, data)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
  a.download = (form.value.title || '草稿') + '.md'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function checkOnline(result, attempt = 0) {
  if (form.value.sha !== result.sha)
    return
  try {
    const r = await fetch('../journal.json?commit=' + result.commit, { cache: 'no-store' })
    const notes = await r.json()
    if (form.value.sha !== result.sha)
      return
    if (notes.some(n => n.sha === result.sha && n.id === result.id)) {
      catalog.value = notes
      publishedPreviews = {}
      message.value = '已上线'
      link.value = articleURL.value
      return
    }
  }
  catch { /* The workflow may still be deploying. */ }
  if (attempt < 24)
    poll = setTimeout(() => checkOnline(result, attempt + 1), 8000)
  else
    message.value = '已提交，请在 GitHub Actions 查看部署结果。'
}
async function publish() {
  if (locked.value)
    return
  error.value = ''
  try {
    const post = current()
    validatePost(post)
    if (!client)
      return login(true)
    busy.value = true
    if (!await save())
      return
    clearTimeout(poll)
    link.value = ''
    const result = await client.publish(post, post.assets, text => message.value = text)
    const { key, assets, ...fields } = post
    const online = { ...fields, ...result }
    catalog.value = [online, ...catalog.value.filter(n => n.id !== online.id)]
    // Pages may still serve the previous build for a few minutes.
    publishedPreviews = assets
    reset({ ...blank(), ...online, assets: {} })
    message.value = '已提交，等待 Pages 上线…'
    link.value = project + '/actions/workflows/pages.yml'
    tab.value = '线上文章'
    checkOnline(result)
    drafts.value = drafts.value.filter(d => d.key !== key)
    await draftStore('delete', key)
  }
  catch (e) {
    message.value = ''
    warn(e)
  }
  finally { busy.value = false }
}
</script>

<template>
  <div class="studio">
    <aside :class="{ shown: sidebar }">
      <a class="brand" href="../"><img :src="'../z.svg'" alt=""> ZANE <small>STUDIO</small></a>
      <button class="new" :disabled="locked" @click="open()">
        ＋&emsp;新建文章
      </button>
      <div class="tabs">
        <button v-for="name in ['线上文章', '本地草稿']" :key="name" :class="{ selected: tab === name }" @click="tab = name; query = ''">
          {{ name }} <small>{{ name === '线上文章' ? catalog.length : drafts.length }}</small>
        </button>
      </div>
      <input v-model="query" type="search" aria-label="搜索文章" placeholder="搜索标题或分类">
      <div class="entries">
        <p v-if="!list.length">{{ loading ? '正在加载…' : '暂无文章' }}</p>
        <div v-for="item in list" :key="item.key || item.id" class="entry" :class="{ current: item.key ? form.key === item.key : form.id === item.id }">
          <button :disabled="locked" @click="open(item)">
            <strong>{{ item.title || '无标题草稿' }}</strong>
            <small>{{ item.date }}　{{ item.category }}</small>
          </button>
          <button v-if="item.key" :disabled="locked" aria-label="删除本地草稿" @click="discard(item)">
            ×
          </button>
        </div>
      </div>
      <a class="back" href="../">↖　查看博客</a>
    </aside>
    <button v-if="sidebar" class="shade" aria-label="关闭文章列表" @click="sidebar = false" />
    <main>
      <header>
        <button class="mobile" aria-label="文章列表" @click="sidebar = true">☰</button>
        <span class="location">{{ form.id ? '编辑文章 / ' + form.id : '新建文章' }}</span>
        <button v-if="!user" :disabled="locked" @click="login()">
          连接 GitHub
        </button>
        <button v-else :disabled="locked" @click="disconnect">
          {{ user }} · 断开
        </button>
        <button :disabled="busy || saving" @click="save">保存草稿</button>
        <button class="publish" :disabled="locked" @click="publish">
          {{ busy ? '处理中…' : processingImages ? '保存图片中…' : '一键发布 ↗' }}
        </button>
      </header>
      <div v-if="error || message" role="status" :class="['banner', { error }]">
        {{ error || message }}
        <a v-if="link && !error" :href="link" target="_blank" rel="noopener">{{ link.startsWith('..') ? '阅读文章 ↗' : '查看部署 ↗' }}</a>
      </div>
      <section class="sheet" :inert="busy || undefined">
        <input v-model="form.title" class="headline" aria-label="文章标题" placeholder="输入文章标题" maxlength="180">
        <div class="properties">
          <label>分类<input v-model="form.category" list="categories" placeholder="选择或输入分类"></label>
          <datalist id="categories"><option v-for="c in categories" :key="c" :value="c" /></datalist>
          <label>标签<input v-model="form.tagsText" placeholder="多个标签用逗号分隔"></label>
          <label>日期<input v-model="form.date" type="date"></label>
        </div>
        <div class="tools">
          <button title="二级标题" @click="format('## ', '', '标题')">H2</button>
          <button title="粗体" @click="format('**', '**')"><b>B</b></button>
          <button title="引用" @click="format('> ')">❝</button>
          <button title="行内代码" @click="format('`', '`', 'code')">&lt;/&gt;</button>
          <button @click="picker.click()">＋ 图片</button>
          <input ref="picker" type="file" hidden multiple accept="image/jpeg,image/png,image/gif,image/webp,image/avif" @change="addImages($event.target.files)">
          <span />
          <button v-for="name in ['写作', '分栏', '预览']" :key="name" :class="{ selected: mode === name }" @click="mode = name; editor?.togglePreview(name !== '写作')">{{ name }}</button>
        </div>
        <MdEditor
          ref="editor" :key="form.key" v-model="form.content" :class="{ onlyPreview: mode === '预览' }"
          :toolbars="[]" :footers="[]" :preview="mode !== '写作'" :sanitize="preview" :read-only="busy"
          no-upload-img no-iconfont no-katex no-mermaid no-highlight no-prettier no-img-zoom-in
          placeholder="在这里写 Markdown，或粘贴图片…" @paste.capture="pasteImages" @on-save="save" @on-upload-img="addImages"
        />
      </section>
      <footer>
        <span>{{ form.content.length }} 字&emsp;{{ saved || '草稿仅保存在本机' }}&emsp;{{ user && uploadNow ? '新图片立即公开' : '图片随文章发布' }}</span>
        <button @click="download">下载 Markdown ↓</button>
      </footer>
    </main>
    <dialog ref="auth" @close="input.value = ''" @cancel="busy && $event.preventDefault()">
      <button class="close" :disabled="busy" aria-label="关闭" @click="auth.close()">×</button>
      <small>GITHUB / {{ owner }}</small>
      <h2>连接写作后台</h2>
      <p>使用仓库所有者的细粒度令牌连接 <b>{{ repository }}</b>。草稿正文保存在本机，点击发布后才会公开。</p>
      <p><a :href="tokenURL" target="_blank" rel="noopener noreferrer">创建细粒度令牌 ↗</a>，仅选择 <b>{{ repo }}</b>，授予 <b>Contents · Read and write</b>。</p>
      <input ref="input" type="password" aria-label="GitHub 令牌" placeholder="github_pat_…" autocomplete="off" spellcheck="false" @keydown.enter.prevent="!busy && connect()">
      <label class="image-option">
        <input v-model="uploadNow" type="checkbox" :disabled="busy">
        <span>连接后，粘贴或选择图片即上传到 GitHub<small>图片会立即公开，删除草稿不会删除仓库中的图片。取消勾选可改为随文章一起发布。</small></span>
      </label>
      <p>令牌只在当前页面内存中使用，刷新或断开即清除。</p>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="publish" :disabled="busy" @click="connect">{{ busy ? '连接中…' : resumePublish ? '连接并发布' : '连接 GitHub' }}</button>
    </dialog>
  </div>
</template>
