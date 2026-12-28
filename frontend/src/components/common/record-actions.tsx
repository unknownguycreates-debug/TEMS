import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { store } from '@/store/store'
import type { Collection } from '@/types'

/** Delete with a confirmation and a toast, for any collection. */
export const removeRecord = (collection: Collection, id: string, name: string, after?: () => void) =>
  confirmAction({
    title: `Delete "${name}"?`,
    body: 'This removes the record from the demo data. You can bring back the original data from the profile menu.',
    confirmLabel: 'Delete',
    destructive: true,
    onConfirm: () => {
      after?.()
      store.remove(collection, id)
      toast.success(`Deleted "${name}"`)
    },
  })

export function RecordActions({ name, onEdit, onDelete }: { name: string; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <>
      {onEdit && <Button variant="ghost" size="icon-sm" aria-label={`Edit ${name}`} onClick={onEdit}><Pencil /></Button>}
      {onDelete && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} className="text-muted-foreground hover:text-destructive" onClick={onDelete}><Trash2 /></Button>}
    </>
  )
}
