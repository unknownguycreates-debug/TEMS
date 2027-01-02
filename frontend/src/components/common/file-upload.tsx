import { FileText, Upload, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { openFile, PROOF, saveFiles } from '@/lib/files'
import { fileSize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { FileRef } from '@/types'

/** Keeps the files in this browser. With the backend, they are sent when the form is saved. Proof is a PDF, JPG or PNG only. */
export function FileUpload({ files, onChange, id, proof, hint = proof ? PROOF.hint : 'PDF, image or document' }: { files: FileRef[]; onChange: (files: FileRef[]) => void; id?: string; hint?: string; proof?: boolean }) {
  const auto = useId()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const take = async (list: FileList | null) => {
    const added = Array.from(list ?? [])
    const saved = await (proof ? saveFiles(added, PROOF.limitMb, PROOF.ending) : saveFiles(added))
    if (saved.length) onChange([...files, ...saved])
  }
  return (
    <div>
      <label
        htmlFor={id ?? auto}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => (e.preventDefault(), setOver(false), take(e.dataTransfer.files))}
        className={cn('border-input hover:bg-accent/50 focus-within:ring-ring flex cursor-pointer items-center gap-3 rounded-md border border-dashed px-4 py-3 transition-colors focus-within:ring-2', over && 'bg-accent')}
      >
        <Upload className="text-muted-foreground size-4 shrink-0" aria-hidden />
        <span><span className="text-primary font-medium">Choose files</span> or drop them here<span className="text-muted-foreground block text-xs">{hint}</span></span>
        <input ref={input} id={id ?? auto} type="file" multiple accept={proof ? PROOF.accept : undefined} className="sr-only" onChange={(e) => take(e.target.files).finally(() => input.current && (input.current.value = ''))} />
      </label>
      <AttachedFiles files={files} onRemove={(i) => onChange(files.filter((_, k) => k !== i))} className="mt-2" />
    </div>
  )
}

export const viewFile = (f: FileRef) =>
  openFile(f).then(
    (found) => !found && toast.info(f.id ? 'This file is no longer stored in this browser.' : 'This is a sample record, so there is no file to open.'),
    () => toast.error('The file could not be opened.'),
  )

export function AttachedFiles({ files, onRemove, className }: { files: FileRef[]; onRemove?: (index: number) => void; className?: string }) {
  if (!files.length) return null
  return (
    <ul className={cn('grid gap-1.5', className)}>
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="bg-muted/60 text-foreground flex items-center gap-2 rounded-md px-3 py-1.5">
          <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <button type="button" className="focus-visible:ring-ring min-w-0 flex-1 truncate rounded-sm text-left outline-none hover:underline focus-visible:ring-2" onClick={() => viewFile(f)}>{f.name}</button>
          <span className="text-muted-foreground shrink-0 text-xs">{fileSize(f.size)}</span>
          {onRemove && <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${f.name}`} onClick={() => onRemove(i)}><X /></Button>}
        </li>
      ))}
    </ul>
  )
}
