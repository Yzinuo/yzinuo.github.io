const extensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['image/avif', 'avif'],
])

export function clipboardImages(clipboard) {
  // Some browsers expose the same files through both lists, others only through items.
  const files = Array.from(clipboard?.files ?? []).filter(file => file.type.startsWith('image/'))
  if (files.length)
    return files
  return Array.from(clipboard?.items ?? [])
    .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
    .map(item => item.getAsFile())
    .filter(Boolean)
}

export function imagePath(file) {
  const extension = extensions.get(file.type)
  if (!extension || !file.size || file.size > 10 * 1024 * 1024)
    throw new Error('请选择 10 MB 以内的非空 JPG、PNG、GIF、WebP 或 AVIF 图片。')
  return `notes/${crypto.randomUUID()}.${extension}`
}

export function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reader.onabort = () => reject(new Error('无法读取图片，请重新粘贴或选择文件。'))
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(file)
  })
}
