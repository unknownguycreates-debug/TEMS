import { formatDistanceToNow } from 'date-fns'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { Panel, PanelLink, RowList } from '@/components/common/blocks'
import { Input } from '@/components/ui/input'
import { plural } from '@/lib/format'
import { latestMessages, previewOf, unreadFor } from '@/lib/messages'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'

/** Dashboard panel: find any student to write to, or continue a recent conversation. */
export function MessagesPanel({ className }: { className?: string }) {
  const { chats } = useCurrentUser()
  const db = useDB()
  const { name } = useStudentLookup()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const unread = unreadFor('faculty', db).length
  const rows = q
    ? db.students.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 4).map((s) => ({ id: s.id, detail: `${s.department}, year ${s.year}`, when: '', unread: 0 }))
    : latestMessages(db).slice(0, 4).map((m) => ({ id: m.studentId, detail: `${m.from === 'faculty' ? 'You: ' : ''}${previewOf(m)}`, when: formatDistanceToNow(new Date(m.date), { addSuffix: true }), unread: unreadFor('faculty', db, m.studentId).length }))
  if (!chats) return null
  return (
    <Panel title="Messages" description={unread ? plural(unread, 'unread message') : 'Write to any student'} action={<PanelLink to="/messages">Open messages</PanelLink>} className={className} flush>
      <div className="relative px-5 pb-4">
        <Search className="text-muted-foreground absolute top-2.5 left-7.5 size-4" aria-hidden />
        <Input aria-label="Find a student to message" placeholder="Find a student to message" className="pl-8.5" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <RowList rows={rows} empty={q ? 'No student has that name.' : 'No conversations yet.'} render={(r) => ({ to: `/messages/${r.id}`, title: name(r.id), detail: r.detail, aside: r.unread ? <span className="text-primary text-[13px] font-semibold">{r.unread} new</span> : <span className="text-muted-foreground text-xs">{r.when}</span> })} />
    </Panel>
  )
}
