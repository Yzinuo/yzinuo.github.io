import index from './index.json'

const files = import.meta.glob('./posts/*.md', { as: 'raw', eager: true })

export const notes = index.map(item => ({
  ...item,
  content: files[`./posts/${item.id}.md`],
  cover: item.cover && import.meta.env.BASE_URL + item.cover,
})).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
