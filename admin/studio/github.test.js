import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { filterArchive } from '../../front/src/journal/archive.js'
import { parsePost, serializePost } from '../../front/src/journal/format.js'
import { github, postDir } from './github.js'

const note = { title: '中文标题 · Test', content: '一段正文\n\n![图](notes/sample.png)', tags: ['技术'], date: '2026-12-16', category: '学习' }
const assets = { 'notes/sample.png': 'data:image/png;base64,YWJj', 'notes/unused.png': 'data:image/png;base64,eHk=' }
function setup({ conflict, wrongUser, media = [] } = {}) {
  const writes = []
  const path = postDir + '25.md'
  const api = github('github_pat_mock', async (url, options) => {
    const { method, body, headers } = options
    assert.equal(headers.Authorization, 'Bearer github_pat_mock')
    assert.equal(options.redirect, 'error')
    if (body)
      writes.push({ method, body: JSON.parse(body) })
    const reply = data => Response.json(data)
    if (url.endsWith('/user')) return reply({ id: wrongUser ? 8 : 42, login: 'writer' })
    if (!url.includes('/git/')) return reply({ owner: { id: 42 }, permissions: { push: true } })
    if (url.endsWith('/git/ref/heads/main')) return reply({ object: { sha: 'head' } })
    if (url.endsWith('/git/commits/head')) return reply({ tree: { sha: 'base' } })
    if (url.includes('/git/trees/base?'))
      return reply({ tree: [{ path: `${postDir}24.md`, sha: 'v1' }, ...media] })
    if (url.endsWith('/git/blobs')) return reply({ sha: 'asset' })
    if (url.endsWith('/git/trees')) return reply({ sha: 'tree', tree: [{ path, sha: 'new' }] })
    if (url.endsWith('/git/commits')) return reply({ sha: 'commit' })
    if (url.endsWith('/git/refs/heads/main')) return conflict ? new Response(null, { status: 422 }) : reply({})
    throw new Error(url)
  })
  return { api, writes }
}

test('new post, metadata and only referenced images share a single non-forced commit', async () => {
  const { api, writes } = setup()
  assert.equal(await api.connect(), 'writer')
  assert.deepEqual(await api.publish(note, assets), { id: 25, sha: 'new', commit: 'commit' })
  assert.equal(writes.length, 4)
  assert.deepEqual(writes[0].body, { encoding: 'base64', content: 'YWJj' })
  assert.equal(writes[1].body.base_tree, 'base')
  assert.deepEqual(writes[1].body.tree.map(x => x.path), [postDir + '25.md', 'front/public/notes/sample.png'])
  assert.deepEqual(parsePost(25, writes[1].body.tree[0].content), { ...note, id: 25, cover: '' })
  assert.deepEqual(writes[2].body.parents, ['head'])
  assert.deepEqual(writes[3], { method: 'PATCH', body: { sha: 'commit', force: false } })
})

test('a newly published category is selectable without any tags', async () => {
  const { api, writes } = setup()
  const category = '新分类'
  await api.publish({ ...note, category, tags: [], content: '没有标签的文章' })
  const post = parsePost(25, writes[0].body.tree[0].content)
  const posts = [post, note, { ...note, tags: ['其他'] }]
  assert.deepEqual(filterArchive(posts).categories, [category, note.category])
  const archive = filterArchive(posts, { category })
  assert.deepEqual(archive.results, [post])
  assert.deepEqual(archive.tags, [])
  assert.deepEqual(filterArchive(posts, { tag: category }).results, [post])
  assert.deepEqual(filterArchive(posts, { category: note.category, tag: '技术', search: 'test' }).results, [note])
})

test('category and tag links stay distinct when both names match', () => {
  const post = { ...note, category: '技术', tags: [] }
  assert.deepEqual(filterArchive([post, note], { category: '技术' }).results, [post])
  assert.deepEqual(filterArchive([post, note], { tag: '技术' }).results, [note])
})

test('immediate upload commits just the selected pictures and never forces a branch update', async () => {
  const { api, writes } = setup()
  await api.uploadImages(assets)
  assert.deepEqual(writes.slice(0, 2).map(w => w.body.content), ['YWJj', 'eHk='])
  assert.deepEqual(writes[2].body.tree.map(x => x.path), ['front/public/notes/sample.png', 'front/public/notes/unused.png'])
  assert.deepEqual(writes[3].body.parents, ['head'])
  assert.deepEqual(writes[4], { method: 'PATCH', body: { sha: 'commit', force: false } })
  await assert.rejects(setup({ conflict: true }).api.uploadImages(assets), /拒绝/)
})

test('retry and publish reuse the exact uploaded bytes, including non-ASCII bytes', async () => {
  const bytes = Buffer.from([137, 80, 78, 71, 0, 255])
  const sha = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
  const { api, writes } = setup({ media: [{ path: 'front/public/notes/sample.png', sha }] })
  const draft = { 'notes/sample.png': `data:image/png;base64,${bytes.toString('base64')}` }
  await api.uploadImages(draft)
  assert.equal(writes.length, 0)
  await api.publish(note, draft)
  assert.equal(writes.length, 3)
  assert.deepEqual(writes[0].body.tree.map(x => x.path), [`${postDir}25.md`])
})

test('refuse overwriting a different picture or uploading outside notes', async () => {
  const { api, writes } = setup({ media: [{ path: 'front/public/notes/sample.png', sha: 'different' }] })
  await assert.rejects(api.uploadImages(assets), /冲突/)
  await assert.rejects(api.publish(note, assets), /冲突/)
  await assert.rejects(api.uploadImages({ 'notes/../index.html': assets['notes/sample.png'] }), /找不到/)
  assert.equal(writes.length, 0)
})

test('refuse stale edits, missing attachments and invalid dates before updating any files', async () => {
  const { api, writes } = setup()
  await assert.rejects(api.publish({ ...note, id: 24, sha: 'older' }), /别处更新/)
  await assert.rejects(api.publish(note), /找不到文内图片/)
  await assert.rejects(api.publish({ ...note, date: '2026-02-29' }), /日期/)
  await assert.rejects(api.publish({ ...note, content: 'github_pat_mock' }), /令牌/)
  assert.equal(writes.length, 0)
})
test('account and branch conflicts fail explicitly', async () => {
  await assert.rejects(setup({ wrongUser: true }).api.connect(), /所有者/)
  await assert.rejects(setup({ conflict: true }).api.publish(note, assets), /拒绝/)
})
test('published catalog preserves Markdown, IDs and byte-level Git file versions', () => {
  const notes = JSON.parse(readFileSync(new URL('../../front/dist/journal.json', import.meta.url)))
  for (const item of notes) {
    const raw = readFileSync(new URL('../../front/src/journal/posts/' + item.id + '.md', import.meta.url))
    const sha = createHash('sha1').update('blob ' + raw.length + '\0').update(raw).digest('hex')
    assert.equal(item.sha, sha)
    assert.deepEqual({ ...parsePost(item.id, serializePost(item)), sha }, item)
  }
})

test('Pages serves the blog from the root and forwards old project links', () => {
  const dist = new URL('../../front/dist/', import.meta.url)
  const read = name => readFileSync(new URL(name, dist), 'utf8')
  const home = read('index.html')
  assert.match(home, /src="\/assets\//)
  assert.doesNotMatch(home, /Gin_Gorm_Blog/)
  const posts = JSON.parse(read('journal.json'))
  for (const route of ['', 'archives/', 'about/', 'admin/', ...posts.map(post => 'article/' + post.id + '/')]) {
    const page = read('Gin_Gorm_Blog/' + route + 'index.html')
    assert.ok(page.includes('location.replace("/' + route + '" + location.search + location.hash)'))
  }
})
