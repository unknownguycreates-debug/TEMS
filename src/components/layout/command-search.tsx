import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { allNavItems } from '@/components/layout/navigation'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { fmtDate } from '@/lib/dates'
import { useCurrentUser, useDB } from '@/store/store'

/** Global search across pages and records. */
export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate()
  const db = useDB()
  const user = useCurrentUser()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onOpenChange])

  const groups: { heading: string; rows: { id: string; title: string; detail?: string; to: string }[] }[] = [
    { heading: 'Pages', rows: allNavItems(user, db).map((n) => ({ id: n.to, title: n.label, to: n.to })) },
    { heading: 'Members', rows: db.students.map((s) => ({ id: s.id, title: s.name, detail: s.department, to: `/members/${s.id}` })) },
    { heading: 'Activities', rows: db.activities.filter((a) => a.status !== 'Returned').map((a) => ({ id: a.id, title: a.title, detail: fmtDate(a.date), to: `/activities/${a.id}` })) },
    { heading: 'Tasks', rows: db.tasks.filter((t) => user.manages || t.studentId === user.id).map((t) => ({ id: t.id, title: t.title, detail: t.status, to: `/tasks/${t.id}` })) },
    { heading: 'Opportunities', rows: db.opportunities.filter((o) => user.manages || o.status === 'Verified').map((o) => ({ id: o.id, title: o.title, detail: o.provider, to: `/locker/${o.id}` })) },
    { heading: 'Funding', rows: (user.manages ? db.funding : []).map((f) => ({ id: f.id, title: f.title, detail: f.provider, to: `/funding/${f.id}` })) },
  ]
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search the portal" description="Find pages, members, activities and tasks">
      <CommandInput placeholder="Search pages, members and activities" />
      <CommandList>
        <CommandEmpty>No results. Try a shorter word.</CommandEmpty>
        {groups.map((g) => (
          <CommandGroup key={g.heading} heading={g.heading}>
            {g.rows.map((r) => (
              <CommandItem key={r.id} value={`${r.title} ${r.detail ?? ''} ${r.id}`} onSelect={() => (onOpenChange(false), navigate(r.to))}>
                <span className="truncate">{r.title}</span>
                {r.detail && <span className="text-muted-foreground ml-auto shrink-0 text-xs">{r.detail}</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
