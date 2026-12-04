const DB_NAME = 'nexarelief'
const STORE = 'operations'

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function run(mode, worker) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const store = tx.objectStore(STORE)
        const request = worker(store)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      }),
  )
}

export function saveOperation(operation) {
  return run('readwrite', (store) => store.put(operation)).then(() => operation)
}

export function listOperations() {
  return run('readonly', (store) => store.getAll()).then((rows) =>
    (rows || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
  )
}

export function getOperation(id) {
  return run('readonly', (store) => store.get(id))
}

export function deleteOperation(id) {
  return run('readwrite', (store) => store.delete(id))
}
