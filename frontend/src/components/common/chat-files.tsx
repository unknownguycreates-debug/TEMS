import { useEffect, useState } from 'react'
import { AttachedFiles, viewFile } from '@/components/common/file-upload'
import { canPreview, readFile } from '@/lib/files'
import type { FileRef } from '@/types'

/** Photos, videos and audio show inside the chat. Other files are listed by name. */
export function ChatFiles({ files }: { files: FileRef[] }) {
  return <div className="grid gap-1.5">{files.map((f, i) => (canPreview(f) ? <Media key={f.id ?? i} file={f} /> : <AttachedFiles key={f.id ?? i} files={[f]} className="[&>li]:bg-card" />))}</div>
}

function Media({ file }: { file: FileRef }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let made = ''
    let gone = false
    readFile(file).then(
      (blob) => {
        if (gone) return
        if (!blob) return setFailed(true)
        made = URL.createObjectURL(blob)
        setUrl(made)
      },
      () => setFailed(true),
    )
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [file])

  // Some phone formats cannot play in every browser. The file can still be downloaded.
  if (failed) return <AttachedFiles files={[file]} className="[&>li]:bg-card" />
  if (file.type?.startsWith('audio/')) return <audio controls src={url || undefined} aria-label={file.name} onError={() => setFailed(true)} className="w-64 max-w-full" />
  // The size is fixed, so the conversation does not jump while media loads.
  const box = 'bg-muted h-48 w-64 max-w-full rounded-md'
  if (!url) return <div className={box} />
  if (file.type?.startsWith('video/')) return <video controls preload="metadata" src={url} aria-label={file.name} onError={() => setFailed(true)} className={`${box} bg-black object-contain`} />
  return (
    <button type="button" aria-label={`Open ${file.name}`} onClick={() => viewFile(file)} className="focus-visible:ring-ring max-w-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2">
      <img src={url} alt={file.name} onError={() => setFailed(true)} className={`${box} object-cover`} />
    </button>
  )
}
