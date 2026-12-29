import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { BACKEND } from '@/lib/api'
import { act } from '@/lib/records'
import { store } from '@/store/store'
import type { Collection } from '@/types'

/** Where the backend keeps a collection. The others are still in the browser. */
const SERVER_PATH: Partial<Record<Collection, string>> = { achievements: 'achievements', activities: 'activities', academic: 'academic', funding: 'funding', events: 'events', eventReports: 'event-reports', sessions: 'sessions', tasks: 'tasks', opportunities: 'opportunities', resources: 'resources', reminders: 'reminders' }
const onServer = (collection: Collection) => BACKEND && collection in SERVER_PATH

/** Delete with a confirmation and a toast, for any collection. */
export const removeRecord = (collection: Collection, id: string, name: string, after?: () => void) =>
  confirmAction({
    title: `Delete "${name}"?`,
    body: onServer(collection) ? 'This removes the record for everyone. It cannot be undone.' : 'This removes the record from the demo data. You can bring back the original data from the profile menu.',
    confirmLabel: 'Delete',
    destructive: true,
    onConfirm: async () => {
      if (onServer(collection)) {
        if (await act('DELETE', `/${SERVER_PATH[collection]}/${id}`, `Deleted "${name}"`)) after?.()
        return
      }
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
