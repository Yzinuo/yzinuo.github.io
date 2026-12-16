const ready = new Promise((resolve, reject) => {
  const open = indexedDB.open('zane-writer-v1', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('drafts', { keyPath: 'key' })
  open.onsuccess = () => resolve(open.result)
  open.onerror = () => reject(open.error)
})

export async function draftStore(method, value) {
  const db = await ready
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', method === 'getAll' ? 'readonly' : 'readwrite')
    const store = tx.objectStore('drafts')
    const request = method === 'getAll' ? store.getAll() : store[method](value)
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}
