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
const routes = ['about', 'archives', ...notes.map(p => 'article/' + p.id)]
for (const route of routes) {
  mkdirSync('dist/' + route, { recursive: true })
  copyFileSync('dist/index.html', 'dist/' + route + '/index.html')
}
// GitHub redirects renamed Git repositories, but not their old Pages URLs.
for (const route of ['', 'admin', ...routes]) {
  const target = route ? '/' + route + '/' : '/'
  const directory = 'dist/Gin_Gorm_Blog/' + route
  mkdirSync(directory, { recursive: true })
  writeFileSync(directory + '/index.html', [
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Zane Blog</title>',
    '<link rel="canonical" href="' + target + '">',
    '<script>location.replace("' + target + '" + location.search + location.hash)</script>',
    '<noscript><meta http-equiv="refresh" content="0;url=' + target + '"></noscript>',
    '<a href="' + target + '">前往新地址</a></html>',
  ].join('\n'))
}
copyFileSync('dist/index.html', 'dist/404.html')
writeFileSync('dist/.nojekyll', '')
for (const file of ['resume/resume-ready.glb', 'images', 'favicon.png', 'ZaneFace.png'])
  rmSync('dist/' + file, { recursive: true, force: true })
console.log('Generated ' + notes.length + ' article routes')
