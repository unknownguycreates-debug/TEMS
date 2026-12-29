import { format } from 'date-fns'
import { Archive, ArrowLeft, Award, Banknote, CalendarCheck, ChevronRight, Link2, ListChecks, MessagesSquare, Paperclip, Search, Send, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState, PageHeader, Person, PersonAvatar } from '@/components/common/blocks'
import { ContactButtons } from '@/components/common/contact-buttons'
import { ChatFiles } from '@/components/common/chat-files'
import { AttachedFiles } from '@/components/common/file-upload'
import { ProfileLinks } from '@/components/common/profile-links'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { BACKEND, messageOf } from '@/lib/api'
import { CHAT_LIMIT_MB, saveFiles } from '@/lib/files'
import { sendMessage, useLiveNotifications } from '@/lib/records'
import { conversationOf, latestMessages, previewOf, unreadFor } from '@/lib/messages'
import { cn } from '@/lib/utils'
import { isFundingOpen } from '@/lib/metrics'
import { NotFound } from '@/pages/not-found'
import { store, useCurrentUser, useDB, useStudentLookup } from '@/store/store'
import type { FileRef, Student } from '@/types'

const time = (iso: string) => format(new Date(iso), 'd MMM, h:mm a')

const RECORD_KINDS = [
  { path: '/activities/', name: 'Activity', icon: CalendarCheck },
  { path: '/tasks/', name: 'Task', icon: ListChecks },
  { path: '/funding/', name: 'Funding', icon: Banknote },
  { path: '/locker/', name: 'Opportunity', icon: Archive },
  { path: '/members/', name: 'Achievement', icon: Award },
]

/** The record a message is about: what kind it is, and its title on up to two lines. */
function RecordSummary({ record }: { record: { label: string; to: string } }) {
  const { name, icon: Icon } = RECORD_KINDS.find((k) => record.to.startsWith(k.path)) ?? { name: 'Record', icon: Link2 }
  return (
    <>
      <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-md"><Icon className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="text-muted-foreground block text-[13px]">{name}</span>
        <span className="text-foreground line-clamp-2 font-semibold break-words">{record.label}</span>
      </span>
    </>
  )
}

export default function Messages() {
  const { id } = useParams()
  const { students } = useDB()
  const { student: me, manages, chats } = useCurrentUser()
  const open = me ?? students.find((s) => s.id === id)
  if (!chats) return <div className="bg-card rounded-lg border"><EmptyState icon={MessagesSquare} title="Private chats" body="These are between each student and the Faculty Advisor." /></div>
  if (manages && id && !open) return <NotFound what="student" />
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Messages" description={manages ? 'Private conversations with member students.' : 'Your private conversation with the Faculty Advisor.'} />
      <div className={cn('bg-card h-[calc(100dvh-13rem)] min-h-112 overflow-hidden rounded-lg border', manages && 'grid grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)]')}>
        {manages && <ConversationList className={cn(open && 'hidden lg:flex')} />}
        {open ? <Conversation key={open.id} student={open} /> : <div className="hidden items-center justify-center lg:flex"><EmptyState icon={MessagesSquare} title="Choose a student" body="Pick a conversation, or search for anyone in the branch." /></div>}
      </div>
    </div>
  )
}

function ConversationList({ className }: { className?: string }) {
  const db = useDB()
  const { get } = useStudentLookup()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const latest = latestMessages(db)
  const rows = q ? db.students.filter((s) => s.name.toLowerCase().includes(q)) : latest.flatMap((m) => get(m.studentId) ?? [])
  return (
    <div className={cn('flex min-h-0 flex-col lg:border-r', className)}>
      <div className="relative border-b p-3">
        <Search className="text-muted-foreground absolute top-5.5 left-5.5 size-4" aria-hidden />
        <Input aria-label="Search all students" placeholder="Search all students" className="pl-8.5" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {rows.length ? (
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
          {rows.map((s) => {
            const last = latest.find((m) => m.studentId === s.id)
            const unread = unreadFor('faculty', db, s.id).length
            return (
              <li key={s.id}>
                <NavLink to={`/messages/${s.id}`} className={({ isActive }) => cn('focus-visible:ring-ring flex items-center justify-between gap-3 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset', isActive ? 'bg-secondary' : 'hover:bg-muted')}>
                  <Person name={s.name} photo={s.photo} detail={last ? `${last.from === 'faculty' ? 'You: ' : ''}${previewOf(last)}` : `${s.department}, year ${s.year}`} />
                  {unread > 0 && <span className="bg-primary text-primary-foreground flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-semibold">{unread}<span className="sr-only"> unread</span></span>}
                </NavLink>
              </li>
            )
          })}
        </ul>
      ) : <p className="text-muted-foreground p-5">{q ? 'No student has that name.' : 'Search for a student to start a conversation.'}</p>}
    </div>
  )
}

function Conversation({ student }: { student: Student }) {
  const db = useDB()
  const { stakeholder, manages } = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState('')
  const [linked, setLinked] = useState(params.get('about') ?? '')
  const [files, setFiles] = useState<FileRef[]>([])
  const [over, setOver] = useState(false)
  const [sending, setSending] = useState(false)
  useLiveNotifications(4000)
  const picker = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const messages = conversationOf(student.id, db)
  const unread = unreadFor(stakeholder, db, student.id).length
  const [advisor] = db.staff

  // An open conversation counts as read, including messages that arrive while it is open.
  useEffect(() => {
    if (unread) store.readMessages(student.id, stakeholder)
  }, [unread, student.id, stakeholder])
  useEffect(() => {
    end.current?.parentElement?.scrollTo({ top: end.current.offsetTop })
  }, [messages.length])

  const records = [
    ...db.activities
      .filter((a) => a.status !== 'Returned' || a.proposedBy === student.id)
      .filter((a) => a.status !== 'Completed' || a.conductedBy.includes(student.id) || a.participants.some((p) => p.studentId === student.id))
      .map((a) => ({ label: a.title, to: `/activities/${a.id}` })),
    ...db.tasks.filter((t) => t.studentId === student.id).map((t) => ({ label: t.title, to: `/tasks/${t.id}` })),
    ...db.funding.filter(isFundingOpen).map((f) => ({ label: f.title, to: `/funding/${f.id}` })),
    ...db.opportunities.filter((o) => o.status === 'Verified').map((o) => ({ label: o.title, to: `/locker/${o.id}` })),
    ...db.achievements.filter((a) => a.studentId === student.id).map((a) => ({ label: a.title, to: `/members/${student.id}#${a.id}` })),
  ]
  const link = records.find((r) => r.to === linked)
  const attach = (to: string) => {
    setLinked(to)
    if (params.has('about')) setParams({}, { replace: true })
  }
  const addFiles = async (list: Iterable<File>) => {
    const saved = await saveFiles(list, CHAT_LIMIT_MB)
    setFiles((now) => [...now, ...saved])
  }
  const send = () => {
    const body = draft.trim()
    if (!body && !files.length) return
    const clear = () => (setDraft(''), setFiles([]), attach(''))
    if (BACKEND) {
      if (sending) return
      setSending(true)
      // What was typed stays in the box when it could not be sent.
      sendMessage(student.id, body, files, link ?? null).then(clear, (e) => toast.error(messageOf(e))).finally(() => setSending(false))
      return
    }
    store.add('messages', { studentId: student.id, from: stakeholder, body, date: new Date().toISOString(), read: false, link: link ?? null, files })
    clear()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    send()
  }

  return (
    <section aria-label={`Conversation with ${manages ? student.name : advisor.name}`} className={cn('flex min-h-0 min-w-0 flex-col', !manages && 'h-full')}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {manages && <Button variant="ghost" size="icon-sm" className="-ml-2 lg:hidden" asChild><Link to="/messages" aria-label="All conversations"><ArrowLeft /></Link></Button>}
          {manages ? <Link to={`/members/${student.id}`} className="min-w-0 hover:underline"><Person name={student.name} photo={student.photo} detail={`${student.department}, year ${student.year}`} /></Link> : <Person name={advisor.name} photo={advisor.photo} detail={advisor.title} />}
        </div>
        {manages ? <ContactButtons student={student} draft={draft} /> : <ProfileLinks person={advisor} />}
      </header>
      <div role="log" aria-label="Messages" tabIndex={0} className="relative min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 outline-none">
        {messages.length ? messages.map((m, i) => {
          const mine = m.from === stakeholder
          return (
            <div key={m.id} className={cn('flex items-end gap-2', mine && 'justify-end')}>
              {!mine && <PersonAvatar name={manages ? student.name : advisor.name} photo={manages ? student.photo : advisor.photo} />}
              <div className={cn('flex max-w-[80%] flex-col md:max-w-lg', mine ? 'items-end' : 'items-start')}>
                <div className={cn('rounded-lg px-3.5 py-2.5', mine ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                  {!!m.files?.length && <ChatFiles files={m.files} />}
                  {m.body && <p className={cn('break-words whitespace-pre-wrap', m.files?.length && 'mt-2')}>{m.body}</p>}
                  {m.link && <Link to={m.link.to} className={cn('bg-card hover:bg-accent focus-visible:ring-ring flex min-w-56 items-center gap-3 rounded-md border p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-offset-2', (m.body || !!m.files?.length) && 'mt-2.5')}><RecordSummary record={m.link} /><ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden /></Link>}
                </div>
                <p className="text-muted-foreground mt-1 text-xs"><span className="sr-only">{mine ? 'You, ' : `${manages ? student.name : advisor.name}, `}</span>{time(m.date)}{mine && i === messages.length - 1 && (m.read ? '. Read' : '. Not read yet')}</p>
              </div>
            </div>
          )
        }) : <EmptyState icon={MessagesSquare} title="No messages yet" body={manages ? `Write the first message to ${student.name.split(' ')[0]}.` : 'Ask the Faculty Advisor anything about your activities or records.'} />}
        <div ref={end} />
      </div>
      <form
        className={cn('border-t p-3', over && 'bg-accent')}
        onSubmit={(e) => (e.preventDefault(), send())}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => (e.preventDefault(), setOver(false), addFiles(Array.from(e.dataTransfer.files)))}
      >
        <AttachedFiles files={files} onRemove={(i) => setFiles(files.filter((_, k) => k !== i))} className="mb-2 max-h-32 overflow-y-auto" />
        {link && (
          <div className="bg-secondary border-primary mb-2 flex items-center gap-3 rounded-md border border-l-4 p-2.5">
            <RecordSummary record={link} />
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${link.label} from this message`} onClick={() => attach('')}><X /></Button>
          </div>
        )}
        <Textarea aria-label="Message" placeholder="Write a message" rows={2} maxLength={1000} className="max-h-32 min-h-16 resize-none" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} onPaste={(e) => e.clipboardData.files.length > 0 && (e.preventDefault(), addFiles(Array.from(e.clipboardData.files)))} />
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <input ref={picker} type="file" multiple hidden aria-label="Photos, videos or files" onChange={(e) => (addFiles(Array.from(e.target.files ?? [])), (e.target.value = ''))} />
            <Button type="button" variant="outline" title={`Up to ${CHAT_LIMIT_MB} MB for each file`} onClick={() => picker.current?.click()}><Paperclip />Attach</Button>
            <Select value={linked} onValueChange={attach}>
              <SelectTrigger aria-label="Link a record" className="h-9"><Link2 className="size-4" aria-hidden />Link<span className="hidden sm:inline"> a record</span></SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-2rem)]">{records.map((r) => <SelectItem key={r.to} value={r.to}>{r.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={sending || (!draft.trim() && !files.length)}><Send />Send</Button>
        </div>
      </form>
    </section>
  )
}
