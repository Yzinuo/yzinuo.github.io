import { localMedia, serializePost } from '../../front/src/journal/format.js'

export const repository = import.meta.env?.VITE_JOURNAL_REPO || 'Yzinuo/yzinuo.github.io'
export const project = 'https://github.com/' + repository
export const postDir = 'front/src/journal/posts/'
const mediaDir = 'front/public/'

// Match the Git blob ID even if the previous upload succeeded but its response was lost.
async function blobId(base64) {
  const raw = atob(base64)
  const header = new TextEncoder().encode(`blob ${raw.length}\0`)
  const bytes = new Uint8Array(header.length + raw.length)
  bytes.set(header)
  for (let i = 0; i < raw.length; i++)
    bytes[header.length + i] = raw.charCodeAt(i)
  const hash = await crypto.subtle.digest('SHA-1', bytes)
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function github(token, send = fetch) {
  const root = '/repos/' + repository
  async function request(path, method = 'GET', data) {
    const response = await send('https://api.github.com' + path, {
      method, cache: 'no-store', redirect: 'error', credentials: 'omit',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: data ? JSON.stringify(data) : undefined,
    })
    if (!response.ok) {
      if (response.status === 401)
        throw new Error('令牌无效或已过期，请重新连接 GitHub。')
      if ([403, 404].includes(response.status))
        throw new Error('无法访问仓库，请检查授权仓库及 Contents 读写权限。')
      if ([409, 422].includes(response.status))
        throw new Error('GitHub 拒绝了本次更新。请先检查分支最新版本和保护规则，草稿会保留。')
      throw new Error('GitHub 请求失败（' + response.status + '），请核对仓库后重试。')
    }
    return response.json()
  }

  async function connect() {
    const [user, repo] = await Promise.all([request('/user'), request(root)])
    if (user.id !== repo.owner.id || !repo.permissions?.push)
      throw new Error('请使用此博客仓库所有者的令牌。')
    return user.login
  }

  async function readMain() {
    const ref = await request(root + '/git/ref/heads/main')
    const head = ref.object.sha
    const base = await request(root + '/git/commits/' + head)
    const listing = await request(root + '/git/trees/' + base.tree.sha + '?recursive=1')
    if (listing.truncated)
      throw new Error('仓库目录过大，无法确认文件版本，已停止发布。')
    const files = new Map(listing.tree.map(item => [item.path, item.sha]))
    return { head, baseTree: base.tree.sha, files }
  }

  async function imageEntries(names, assets, files, progress) {
    const tree = []
    for (const name of names) {
      const path = mediaDir + name
      if (files.has(path) && !Object.hasOwn(assets, name))
        continue
      const data = assets[name]
      if (!/^notes\/[a-z0-9-]+\.(jpg|png|gif|webp|avif)$/i.test(name)
        || !/^data:image\/(jpeg|png|gif|webp|avif);base64,./.test(data))
        throw new Error(`找不到文内图片 ${name}，请重新插入。`)
      const content = data.split(',')[1]
      if (files.has(path)) {
        if (await blobId(content) !== files.get(path))
          throw new Error('图片文件名冲突，请重新插入。')
        continue
      }
      progress?.(`上传图片 ${tree.length + 1}…`)
      const file = await request(`${root}/git/blobs`, 'POST', { encoding: 'base64', content })
      tree.push({ path, mode: '100644', type: 'blob', sha: file.sha })
    }
    return tree
  }

  async function commitTree(head, tree, message) {
    const commit = await request(`${root}/git/commits`, 'POST', { message, tree, parents: [head] })
    // A concurrent change must fail, never force push over somebody else's commit.
    await request(`${root}/git/refs/heads/main`, 'PATCH', { sha: commit.sha, force: false })
    return commit.sha
  }

  async function uploadImages(assets) {
    const { head, baseTree, files } = await readMain()
    const tree = await imageEntries(Object.keys(assets), assets, files)
    if (!tree.length)
      return
    const next = await request(`${root}/git/trees`, 'POST', { base_tree: baseTree, tree })
    await commitTree(head, next.sha, `上传博文配图 · ${tree.length} 张`)
  }

  async function publish(post, assets = {}, progress = () => {}) {
    const source = serializePost(post)
    if (source.includes(token))
      throw new Error('正文包含当前令牌，已阻止发布。')
    progress('检查远端版本…')
    const { head, baseTree, files } = await readMain()
    const ids = [...files.keys()].filter(p => p.startsWith(postDir) && /^\d+\.md$/.test(p.slice(postDir.length)))
      .map(p => Number(p.slice(postDir.length, -3)))
    const id = post.id ?? Math.max(0, ...ids) + 1
    if (!Number.isSafeInteger(id) || id < 1)
      throw new Error('无效的文章编号')
    const path = postDir + id + '.md'
    if (post.id != null && (!post.sha || post.sha !== files.get(path)))
      throw new Error('文章已在别处更新。请先下载草稿，再加载线上版本核对，避免覆盖新内容。')

    const images = await imageEntries(localMedia(post), assets, files, progress)
    const tree = [{ path, mode: '100644', type: 'blob', content: source }, ...images]
    progress('提交文章和图片…')
    const next = await request(`${root}/git/trees`, 'POST', { base_tree: baseTree, tree })
    let sha = next.tree.find(item => item.path === path)?.sha
    if (!sha) {
      const full = await request(root + '/git/trees/' + next.sha + '?recursive=1')
      sha = full.tree.find(item => item.path === path)?.sha
    }
    if (!sha)
      throw new Error('GitHub 未返回文章版本，已停止提交。')
    if (next.sha === baseTree)
      throw new Error('线上内容与当前文章一致，无需重复提交。')
    const commit = await commitTree(head, next.sha, (post.id ? '更新博文 · ' : '发布博文 · ') + post.title)
    return { id, sha, commit }
  }
  return { connect, uploadImages, publish }
}
