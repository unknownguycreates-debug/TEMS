import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader, Portrait } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { removeRecord } from '@/components/common/record-actions'
import { Button } from '@/components/ui/button'
import { TOOLS } from '@/lib/constants'
import { fmtDate } from '@/lib/dates'
import { openAssignForm, openPositionForm } from '@/lib/record-forms'
import { store, useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { Position } from '@/types'

const vacate = (p: Position, holder: string) =>
  confirmAction({
    title: `Remove ${holder} as ${p.name}?`, body: 'The position becomes vacant and they lose the tools that come with it.', confirmLabel: 'Remove', destructive: true,
    onConfirm: () => (store.update('positions', p.id, { holderId: '', since: '' }), toast.success(`${p.name} is now vacant`)),
  })

export default function Positions() {
  const { positions } = useDB()
  const { get } = useStudentLookup()
  const manage = useCurrentUser().can('approve')
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Positions and responsibilities" description="Who holds each position in the student branch, and what they are responsible for." actions={manage && <Button onClick={() => openPositionForm()}><Plus />Add position</Button>} />
      <ul className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {positions.map((p) => {
          const s = get(p.holderId)
          return (
            <li key={p.id} className="bg-card flex flex-col gap-5 rounded-lg border p-5 sm:flex-row">
              <div className="w-28 shrink-0">
                {s ? <Link to={`/members/${s.id}`} className="focus-visible:ring-ring block rounded-md outline-none focus-visible:ring-2"><Portrait name={s.name} photo={s.photo} className="rounded-md" /></Link> : <div className="text-muted-foreground flex aspect-[4/5] items-center justify-center rounded-md border border-dashed">Vacant</div>}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                {s && <p><Link to={`/members/${s.id}`} className="text-primary font-medium hover:underline">{s.name}</Link><span className="text-muted-foreground">, since {fmtDate(p.since)}</span></p>}
                <p className="text-muted-foreground mt-1">{p.summary}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5">{p.duties.map((d) => <li key={d}>{d}</li>)}</ul>
                {p.tools.length > 0 && <p className="text-muted-foreground mt-3 text-[13px]">Can manage: {TOOLS.filter((t) => p.tools.includes(t.value)).map((t) => t.label.toLowerCase()).join(', ')}</p>}
                {manage && (
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
                    <Button size="sm" variant="outline" onClick={() => openAssignForm(p)}>{s ? 'Change holder' : 'Assign member'}</Button>
                    {s && <Button size="sm" variant="ghost" onClick={() => vacate(p, s.name)}>Make vacant</Button>}
                    <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label={`Edit ${p.name}`} onClick={() => openPositionForm(p)}><Pencil /></Button>
                    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${p.name}`} onClick={() => removeRecord('positions', p.id, p.name)}><Trash2 /></Button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
