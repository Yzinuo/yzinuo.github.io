import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { localMedia, parsePost } from './src/journal/format.js'

const notes = []
for (const file of readdirSync('src/journal/posts').filter(file => file.endsWith('.md'))) {
  if (!/^[1-9]\d*\.md$/.test(file))
    throw new Error('Invalid filename ' + file)
  const bytes = readFileSync('src/journal/posts/' + file)
  const note = parsePost(Number(file.slice(0, -3)), bytes.toString())
  for (const image of localMedia(note)) {
    if (!existsSync('dist/' + image))
      throw new Error('Missing local media ' + image)
  }
  // Git blob identity lets the editor detect an update since the last Pages build.
  const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
  notes.push({ ...note, sha })
}
notes.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
writeFileSync('dist/journal.json', JSON.stringify(notes))
for (const route of ['about', 'archives', ...notes.map(p => 'article/' + p.id)]) {
  mkdirSync('dist/' + route, { recursive: true })
  copyFileSync('dist/index.html', 'dist/' + route + '/index.html')
}
copyFileSync('dist/index.html', 'dist/404.html')
writeFileSync('dist/.nojekyll', '')
for (const file of ['resume/resume-ready.glb', 'images', 'favicon.png', 'ZaneFace.png'])
  rmSync('dist/' + file, { recursive: true, force: true })
console.log('Generated ' + notes.length + ' article routes')
