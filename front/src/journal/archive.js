export function filterArchive(posts, { category = '', tag = '', search = '' } = {}) {
  const categories = [...new Set(posts.map(post => post.category).filter(Boolean))]

  // Older archive URLs used ?tag= for both categories and tags.
  if (!category && categories.includes(tag) && !posts.some(post => post.tags.includes(tag))) {
    category = tag
    tag = ''
  }

  const group = category ? posts.filter(post => post.category === category) : posts
  const tags = [...new Set(group.flatMap(post => post.tags))]
  const keyword = search.trim().toLowerCase()
  const results = group.filter(post =>
    (!tag || post.tags.includes(tag))
    && (!keyword || [post.title, post.content, post.category, ...post.tags].join(' ').toLowerCase().includes(keyword)),
  )
  return { categories, category, tags, tag, results }
}
