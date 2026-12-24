import { Camera } from 'lucide-react'
import { useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

const WIDTH = 360
const HEIGHT = 450

/** Crop to a 4:5 portrait and shrink, so photos fit in browser storage. */
async function toPortrait(file: File) {
  const image = await createImageBitmap(file)
  const scale = Math.max(WIDTH / image.width, HEIGHT / image.height)
  const w = image.width * scale
  const h = image.height * scale
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  // Faces sit in the upper part of a portrait, so trim more from the bottom than the top.
  ctx.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) * 0.25, w, h)
  return canvas.toDataURL('image/jpeg', 0.85)
}

export function PhotoUpload({ photo, onChange }: { photo: string; onChange: (photo: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const take = async (file?: File) => {
    if (!file) return
    try {
      onChange(await toPortrait(file))
      toast.success('Photo saved')
    } catch {
      toast.error('That file could not be read as a photo. Try a JPG or PNG.')
    }
  }
  return (
    <div className="grid gap-1">
      <input ref={input} type="file" accept="image/*" aria-label="Profile photo" className="sr-only" tabIndex={-1} onChange={(e) => (take(e.target.files?.[0]), (e.target.value = ''))} />
      <Button size="sm" variant="outline" onClick={() => input.current?.click()}><Camera />{photo ? 'Change photo' : 'Add photo'}</Button>
      {photo && <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => (onChange(''), toast.success('Photo removed'))}>Remove photo</Button>}
    </div>
  )
}
