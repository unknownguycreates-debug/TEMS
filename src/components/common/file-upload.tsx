import { FileText, Upload, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { fileSize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { FileRef } from '@/types'

/** Demo upload. Only the file name and size are kept, nothing leaves the browser. */
export function FileUpload({ files, onChange, id, hint = 'PDF, image or document' }: { files: FileRef[]; onChange: (files: FileRef[]) => void; id?: string; hint?: string }) {
  const auto = useId()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const take = (list: FileList | null) => list && onChange([...files, ...Array.from(list, (f) => ({ name: f.name, size: f.size }))])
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
        <input ref={input} id={id ?? auto} type="file" multiple className="sr-only" onChange={(e) => (take(e.target.files), (e.target.value = ''))} />
      </label>
      <AttachedFiles files={files} onRemove={(i) => onChange(files.filter((_, k) => k !== i))} className="mt-2" />
    </div>
  )
}

export function AttachedFiles({ files, onRemove, className }: { files: FileRef[]; onRemove?: (index: number) => void; className?: string }) {
  if (!files.length) return null
  return (
    <ul className={cn('grid gap-1.5', className)}>
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="bg-muted/60 flex items-center gap-2 rounded-md px-3 py-1.5">
          <FileText className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{f.name}</span>
          <span className="text-muted-foreground text-xs">{fileSize(f.size)}</span>
          {onRemove && <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${f.name}`} onClick={() => onRemove(i)}><X /></Button>}
        </li>
      ))}
    </ul>
  )
}
