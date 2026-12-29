import { formatDistanceToNow } from 'date-fns'
import { BellOff, Mail, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { api, BACKEND, messageOf } from '@/lib/api'
import { EmptyState, PageHeader, Panel } from '@/components/common/blocks'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { Button } from '@/components/ui/button'
import { fmtDate, relativeDay } from '@/lib/dates'
import { emailReminder, openReminderForm } from '@/lib/record-forms'
import { cn } from '@/lib/utils'
import { useCurrentUser, useDB, useNotifications, useStudentLookup, useUpcomingReminders } from '@/store/store'

export default function Reminders() {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  const { items, unread, isRead, markRead, markAll } = useNotifications()
  const upcoming = useUpcomingReminders()
  const manage = user.manages
  const { activities } = useDB()
  const audience = (a: string) => a.startsWith('activity:') ? `members registered for ${activities.find((x) => `activity:${x.id}` === a)?.title ?? 'a deleted activity'}` : ({ all: 'Everyone', student: 'All member students', faculty: 'Faculty Advisor' })[a] ?? name(a)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Reminders and notifications" description={unread ? `${unread} unread` : 'You are up to date.'} actions={<>{unread > 0 && <Button variant="outline" onClick={markAll}>Mark all as read</Button>}{manage && <Button onClick={() => openReminderForm(user.name)}><Plus />New reminder</Button>}</>} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
        <Panel title="Notifications" className="lg:col-span-3" flush>
          {items.length ? (
            <ul className="divide-y border-t">
              {items.map((n) => (
                <li key={n.id} className="flex items-start gap-3 px-5 py-4">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', isRead(n) ? 'bg-transparent' : 'bg-primary')} aria-hidden />
                  <div className="min-w-0 flex-1"><p className={cn(isRead(n) ? 'font-medium' : 'font-semibold')}>{n.title}{!isRead(n) && <span className="sr-only"> (unread)</span>}</p><p className="text-muted-foreground">{n.body}</p><p className="text-muted-foreground mt-1 text-xs">{formatDistanceToNow(new Date(n.date), { addSuffix: true })}</p></div>
                  {n.source !== 'reminders' ? <Button size="sm" variant="outline" onClick={() => (markRead(n), navigate(n.link))}>Open</Button> : !isRead(n) && <Button size="sm" variant="outline" onClick={() => markRead(n)}>Mark read</Button>}
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={BellOff} title="No notifications yet" />}
        </Panel>
        <Panel title="Upcoming reminders" description={manage ? 'Everything scheduled for members' : 'Scheduled for you'} className="lg:col-span-2" flush>
          {upcoming.length ? (
            <ul className="divide-y border-t">
              {upcoming.map((r) => (
                <li key={r.id + r.automatic} className="flex items-start gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.title}</p>
                    <p className="text-muted-foreground">{r.body}</p>
                    <p className="mt-1 text-[13px]"><span className="font-medium">{fmtDate(r.date)}</span><span className="text-muted-foreground">, {relativeDay(r.date).toLowerCase()}. {r.automatic ? 'Automatic' : manage ? `To ${audience(r.audience)}` : `From ${r.by}`}{r.automatic && manage && `, to everyone registered`}</span></p>
                  </div>
                  {manage && !r.automatic && <div className="flex shrink-0">{r.audience !== 'faculty' && <Button variant="ghost" size="icon-sm" aria-label={`Email ${r.title}`} title="Draft an email" onClick={() => emailReminder(r)}><Mail /></Button>}<RecordActions name={r.title} onEdit={() => openReminderForm(user.name, r)} onDelete={() => removeRecord('reminders', r.id, r.title)} /></div>}
                </li>
              ))}
            </ul>
          ) : <p className="text-muted-foreground px-5 pb-6">Nothing scheduled.</p>}
        </Panel>
      </div>
      {BACKEND && manage && <FailedEmails />}
    </div>
  )
}

/** Emails the portal gave up on after several tries, so the person can be told another way. */
function FailedEmails() {
  const [failed, setFailed] = useState<{ id: string; recipient: string; subject: string; date: string; error: string }[]>()
  useEffect(() => {
    api<NonNullable<typeof failed>>('GET', '/emails/failed').then(setFailed, (e) => toast.error(messageOf(e)))
  }, [])
  if (!failed) return null
  return (
    <Panel title="Emails that could not be sent" description="The portal tried 8 times. Tell these people another way, or ask them to use Forgot password." flush>
      {failed.length ? (
        <ul className="divide-y border-t">
          {failed.map((f) => (
            <li key={f.id} className="px-5 py-3">
              <p className="font-medium break-words">{f.subject}</p>
              <p className="text-muted-foreground text-[13px] break-all">{f.recipient}, {fmtDate(f.date.slice(0, 10))}. {f.error}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground px-5 pb-6">Every email has gone out, or is still being tried.</p>}
    </Panel>
  )
}
