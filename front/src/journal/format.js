import { parse, stringify } from 'yaml'

export function validatePost({ title, date, category, tags, content, cover = '' }) {
  if (typeof title !== 'string' || !title.trim() || /[\r\n]/.test(title))
    throw new Error('请输入单行标题')
  const day = new Date(date + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+day) || day.toISOString().slice(0, 10) !== date)
    throw new Error('请输入有效的发布日期')
  if (typeof category !== 'string' || !category.trim())
    throw new Error('请填写分类')
  if (!Array.isArray(tags) || tags.some(t => typeof t !== 'string' || !t.trim()))
    throw new Error('标签必须是文字列表')
  if (typeof content !== 'string' || !content.trim())
    throw new Error('正文不能为空')
  if (cover && !/^notes\/[\w-]+\.(png|jpe?g|webp|gif|avif)$/i.test(cover))
    throw new Error('封面必须是 notes 目录中的图片')
}

export function parsePost(id, raw) {
  if (!Number.isSafeInteger(id) || id < 1)
    throw new Error('文章文件名必须是正整数')
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(raw)
  if (!match)
    throw new Error(`${id}.md 缺少 YAML 文章信息`)
  const { title, date, category, tags = [], cover = '' } = parse(match[1], { maxAliasCount: 0 })
  const post = { id, title, date, category, tags, cover, content: raw.slice(match[0].length) }
  validatePost(post)
  return post
}

export function serializePost(post) {
  validatePost(post)
  const { title, date, category, tags, cover } = post
  const info = stringify({ title, date, category, tags, ...(cover ? { cover } : {}) }, { lineWidth: 0 })
  return `---\n${info}---\n${post.content}`
}

export function localMedia(post) {
  const files = [...post.content.matchAll(/(?:!\[[^\]\n]*\]\(|<img\b[^>]*?\bsrc=["']?)(notes\/[\w.-]+)/gi)].map(m => m[1])
  if (post.cover)
    files.push(post.cover)
  return [...new Set(files)]
}
