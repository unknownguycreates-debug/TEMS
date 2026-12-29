import { Copy, Mail } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { api, BACKEND, messageOf } from '@/lib/api'
import { loadRecords } from '@/lib/records'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { upcomingEvents, yearCalendars } from '@/lib/calendar-email'
import { EMAIL_TEMPLATES, fillTemplate, type TemplateId } from '@/lib/email-templates'
import { plural } from '@/lib/format'
import { isOpen } from '@/lib/opportunities'
import { recipientsOf, store, useCurrentUser, useDB } from '@/store/store'

interface Draft {
  to: string[]
  template?: TemplateId
  /** Id of the task, opportunity, reminder, event or academic year the template is about. */
  recordId?: string
  /** Text to start a blank email with. */
  text?: string
}

let current: (Draft & { key: number }) | null = null
const listeners = new Set<() => void>()
const set = (next: typeof current) => {
  current = next
  listeners.forEach((l) => l())
}
let count = 0
/** Open the email window from anywhere. It fills in a template. The backend sends it, and the demo hands it to the mail app. */
export const openEmail = (draft: Draft) => set({ ...draft, key: ++count })

export function EmailHost() {
  const draft = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => current)
  return <Dialog open={!!draft} onOpenChange={(open) => !open && set(null)}>{draft && <EmailBody key={draft.key} draft={draft} />}</Dialog>
}

function EmailBody({ draft }: { draft: Draft }) {
  const db = useDB()
  const { chats } = useCurrentUser()
  const [sending, setSending] = useState(false)
  const people = db.students.filter((s) => draft.to.includes(s.id))
  const one = people.length === 1 ? people[0] : undefined
  const tasks = db.tasks.filter((t) => one && t.studentId === one.id)
  const opportunities = db.opportunities.filter(isOpen)
  const reminders = db.reminders.filter((r) => {
    const recipients = recipientsOf(r.audience, db)
    return people.every((s) => recipients.includes(s))
  })
  const events = upcomingEvents(db)
  const calendars = yearCalendars(db)
  const records = { none: [], task: tasks, opportunity: opportunities, reminder: reminders, event: events, calendar: calendars }
  const templates = EMAIL_TEMPLATES.filter((t) => !t.about || records[t.about].length)
  const recordsFor = (id: TemplateId) => records[EMAIL_TEMPLATES.find((t) => t.id === id)?.about ?? 'none']
  const fill = (id: TemplateId, recordId: string) =>
    fillTemplate(id, { name: one?.name ?? '', advisor: db.staff[0].name, task: tasks.find((t) => t.id === recordId), opportunity: opportunities.find((o) => o.id === recordId), reminder: reminders.find((r) => r.id === recordId), event: events.find((e) => e.id === recordId), calendar: calendars.find((c) => c.id === recordId) })

  const [template, setTemplate] = useState<TemplateId>(draft.template ?? 'blank')
  const [recordId, setRecordId] = useState(draft.recordId ?? '')
  const [email, setEmail] = useState(() => {
    const filled = fill(draft.template ?? 'blank', draft.recordId ?? '')
    return draft.text ? { ...filled, body: filled.body.replace('\n\n\n\n', `\n\n${draft.text}\n\n`) } : filled
  })
  const [post, setPost] = useState(!['reminder', 'event', 'calendar'].includes(draft.template ?? '')) // Students already see these in the portal.
  const send = () => {
    setSending(true)
    api<{ sent: number }>('POST', '/emails', { studentIds: people.map((s) => s.id), subject: email.subject, body: email.body, post: post && chats })
      .then(({ sent }) => {
        toast.success(`Sending to ${plural(sent, 'member')}`)
        set(null)
        return loadRecords()
      })
      .catch((e) => toast.error(messageOf(e)))
      .finally(() => setSending(false))
  }
  const choices = recordsFor(template)
  const choose = (id: TemplateId, record?: string) => {
    const available = recordsFor(id)
    const next = record ?? available.find((r) => r.id === recordId)?.id ?? available[0]?.id ?? ''
    setTemplate(id)
    setRecordId(next)
    setEmail(fill(id, next))
  }
  const addresses = people.map((s) => s.email).filter(Boolean)
  // Several people go in Bcc, so nobody sees the others' addresses.
  const query = [one ? '' : `bcc=${addresses.map(encodeURIComponent).join(',')}`, `subject=${encodeURIComponent(email.subject)}`, `body=${encodeURIComponent(email.body.replace(/\n/g, '\r\n'))}`].filter(Boolean).join('&')
  const href = `mailto:${one ? encodeURIComponent(addresses[0] ?? '').replace('%40', '@') : ''}?${query}`
  // Some mail apps cut off or refuse links longer than about 2,000 characters.
  const long = href.length > 2000
  const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error('It could not be copied.'))
  const opened = () => {
    if (post) people.forEach((s) => store.add('messages', { studentId: s.id, from: 'faculty', body: email.body, date: new Date().toISOString(), read: false, link: null }))
    toast.success(post ? 'Opened in your mail app and posted in Messages' : 'Opened in your mail app')
    set(null)
  }

  return (
    <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-xl">
      <DialogHeader className="border-b px-6 py-4 text-left">
        <DialogTitle>Email {one?.name ?? plural(people.length, 'member')}</DialogTitle>
        <DialogDescription>{BACKEND ? 'Check the text. The portal sends it when you press Send.' : 'Your mail app opens with this text. It is sent when you press send there.'}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
        {long && !BACKEND && <p className="text-muted-foreground text-[13px] sm:col-span-2">This email is long. If your mail app opens it empty or cut off, <button type="button" className="text-primary font-medium underline underline-offset-2" onClick={() => copy(email.body, 'Email text copied')}>copy the text</button> and paste it there.</p>}
        <div className="grid content-start gap-1.5">
          <Label htmlFor="email-template">Template</Label>
          <Select value={template} onValueChange={(v) => choose(v as TemplateId)}>
            <SelectTrigger id="email-template" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {choices.length > 0 && (
          <div className="grid min-w-0 content-start gap-1.5">
            <Label htmlFor="email-record">About</Label>
            <Select value={recordId} onValueChange={(v) => choose(template, v)}>
              <SelectTrigger id="email-record" className="w-full min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent>{choices.map((r) => <SelectItem key={r.id} value={r.id}>{r.title}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="email-subject">Subject</Label><Input id="email-subject" value={email.subject} onChange={(e) => setEmail({ ...email, subject: e.target.value })} /></div>
        <div className="grid gap-1.5 sm:col-span-2"><Label htmlFor="email-body">Email</Label><Textarea id="email-body" rows={11} className="max-h-none" value={email.body} onChange={(e) => setEmail({ ...email, body: e.target.value })} /></div>
        {(chats || !BACKEND) && <label className="flex items-center gap-2 sm:col-span-2"><Checkbox checked={post} onCheckedChange={(v) => setPost(!!v)} />Also post it in {one ? "the student's chat" : "each student's chat"}</label>}
      </div>
      <DialogFooter className="border-t px-6 py-4">
        {!one && !BACKEND && <Button variant="outline" className="sm:mr-auto" onClick={() => copy(addresses.join(', '), 'Addresses copied. Paste them in the Bcc field.')}><Copy />Copy addresses</Button>}
        <Button variant="outline" onClick={() => set(null)}>Cancel</Button>
        {BACKEND ? <Button disabled={sending || !people.length || !email.subject.trim() || !email.body.trim()} onClick={send}><Mail />Send</Button> : addresses.length ? <Button asChild><a href={href} onClick={opened}><Mail />Open in mail app</a></Button> : <Button disabled>No email address saved</Button>}
      </DialogFooter>
    </DialogContent>
  )
}
