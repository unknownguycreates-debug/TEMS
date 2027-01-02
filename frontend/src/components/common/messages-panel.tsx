import { formatDistanceToNow } from 'date-fns'
import { ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Panel, PanelLink, Person, RowList } from '@/components/common/blocks'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { plural } from '@/lib/format'
import { latestMessages, previewOf, unreadFor } from '@/lib/messages'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'

/** Dashboard panel: choose any student to write to, or continue a recent conversation. */
export function MessagesPanel({ className }: { className?: string }) {
  const { chats } = useCurrentUser()
  const db = useDB()
  const { name } = useStudentLookup()
  const unread = unreadFor('faculty', db).length
  const rows = latestMessages(db).slice(0, 4).map((m) => ({ id: m.studentId, detail: `${m.from === 'faculty' ? 'You: ' : ''}${previewOf(m)}`, when: formatDistanceToNow(new Date(m.date), { addSuffix: true }), unread: unreadFor('faculty', db, m.studentId).length }))
  if (!chats) return null
  return (
    <Panel title="Messages" description={unread ? plural(unread, 'unread message') : 'Write to any student'} action={<PanelLink to="/messages">Open messages</PanelLink>} className={className} flush>
      <div className="px-5 pb-4"><RecipientPicker /></div>
      <RowList rows={rows} empty="No conversations yet." render={(r) => ({ to: `/messages/${r.id}`, title: name(r.id), detail: r.detail, aside: r.unread ? <span className="text-primary text-[13px] font-semibold">{r.unread} new</span> : <span className="text-muted-foreground text-xs">{r.when}</span> })} />
    </Panel>
  )
}

/** A dropdown of every student who can sign in, with a search. Choosing one opens the conversation. */
function RecipientPicker() {
  const { students } = useDB()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const people = students.filter((s) => s.account !== 'OFF').sort((a, b) => a.name.localeCompare(b.name))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-haspopup="listbox" className="w-full justify-between font-normal">Choose a student to message<ChevronsUpDown className="text-muted-foreground" aria-hidden /></Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command filter={(value, search) => Number(search.toLowerCase().split(/\s+/).every((word) => value.toLowerCase().includes(word)))}>
          <CommandInput placeholder="Search by name, college ID or department" />
          <CommandList>
            <CommandEmpty>No student matches.</CommandEmpty>
            {people.map((s) => (
              <CommandItem key={s.id} value={`${s.name} ${s.enrollment} ${s.department} ${s.id}`} onSelect={() => navigate(`/messages/${s.id}`)}>
                <Person name={s.name} photo={s.photo} detail={`${s.enrollment ? `${s.enrollment}, ` : ''}${s.department}, year ${s.year}`} />
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
