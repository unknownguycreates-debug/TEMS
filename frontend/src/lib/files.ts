import { toast } from 'sonner'
import { BACKEND } from '@/lib/api'
import { uid } from '@/lib/format'
import type { FileRef } from '@/types'

const RECORD_LIMIT_MB = 25
export const CHAT_LIMIT_MB = 10
/** What counts as proof: achievement evidence, bills and receipts. The backend checks the same. */
export const PROOF = { limitMb: 10, accept: '.pdf,.jpg,.jpeg,.png', ending: /\.(pdf|jpe?g|png)$/i, hint: 'PDF, JPG or PNG, up to 10 MB each' }
/** Only these open in a tab. Anything else is downloaded, so an uploaded web page can never run inside the portal. */
const VIEWABLE = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif']

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('sb-portal-files', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

async function run<T>(mode: IDBTransactionMode, action: (files: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('files', mode)
      const request = action(tx.objectStore('files'))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

/** Uploads stay in this browser, next to the rest of the demo data. */
async function saveFile(file: File): Promise<FileRef> {
  const id = uid('file')
  await run('readwrite', (files) => files.put(file, id))
  return { id, name: file.name, size: file.size, type: file.type }
}

/** Saves what fits the limit for each file, and says which files were left out. */
export async function saveFiles(list: Iterable<File>, limitMb = RECORD_LIMIT_MB, ending?: RegExp) {
  const saved: FileRef[] = []
  for (const file of list) {
    if (ending && !ending.test(file.name)) toast.error(`${file.name} was not added. Only PDF, JPG and PNG files are accepted.`)
    else if (file.size > limitMb * 1024 * 1024) toast.error(`${file.name} is larger than ${limitMb} MB, so it was not added.`)
    else await saveFile(file).then((ref) => saved.push(ref), () => toast.error(`This browser could not store ${file.name}.`))
  }
  return saved
}

/** Files kept by the backend have a UUID. Those kept in this browser do not. */
export const isServerFile = (id?: string) => BACKEND && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id ?? '')

export const readFile = async ({ id }: FileRef) => {
  if (!isServerFile(id)) return id ? run<Blob | undefined>('readonly', (files) => files.get(id)) : undefined
  const response = await fetch(`/api/files/${id}`)
  return response.ok ? response.blob() : undefined
}

export const canPreview = ({ id, type = '' }: FileRef) => !!id && (/^(video|audio)\//.test(type) || (type.startsWith('image/') && VIEWABLE.includes(type)))

/** Returns false for sample records, which have a name but no file behind them. */
export async function openFile(ref: FileRef) {
  const file = await readFile(ref)
  if (!file) return false
  const url = URL.createObjectURL(file)
  if (!VIEWABLE.includes(file.type) || !window.open(url, '_blank')) Object.assign(document.createElement('a'), { href: url, download: ref.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}

export const clearFiles = () => run('readwrite', (files) => files.clear())
