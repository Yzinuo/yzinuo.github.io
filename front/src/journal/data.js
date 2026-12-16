import { parsePost } from './format'

const files = import.meta.glob('./posts/*.md', { as: 'raw', eager: true })
export const notes = Object.entries(files).map(([path, raw]) => {
  const item = parsePost(Number(path.split('/').pop().slice(0, -3)), raw)
  return { ...item, cover: item.cover && import.meta.env.BASE_URL + item.cover }
}).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
