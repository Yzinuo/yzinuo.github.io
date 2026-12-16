import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const notes = JSON.parse(readFileSync('src/journal/index.json', 'utf8'))
const ids = new Set()
for (const note of notes) {
  if (!Number.isSafeInteger(note.id) || ids.has(note.id) || !note.title || !note.date || !Array.isArray(note.tags))
    throw new Error('Invalid or duplicate post ' + note.id)
  ids.add(note.id)
  const body = readFileSync('src/journal/posts/' + note.id + '.md', 'utf8')
  for (const file of [...body.matchAll(/(?<![\w/])notes\/[\w.-]+/g)].map(m => m[0]).concat(note.cover || [])) {
    if (!existsSync('dist/' + file))
      throw new Error('Missing local media ' + file)
  }
}
for (const route of ['about', 'archives', ...notes.map(p => 'article/' + p.id)]) {
  mkdirSync('dist/' + route, { recursive: true })
  copyFileSync('dist/index.html', 'dist/' + route + '/index.html')
}
copyFileSync('dist/index.html', 'dist/404.html')
writeFileSync('dist/.nojekyll', '')
for (const file of ['resume/resume-ready.glb', 'images', 'favicon.png', 'ZaneFace.png'])
  rmSync('dist/' + file, { recursive: true, force: true })
console.log('Generated ' + notes.length + ' article routes')
