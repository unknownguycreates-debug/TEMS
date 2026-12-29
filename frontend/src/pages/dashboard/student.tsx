import { Award, Camera, KeyRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader, Panel, PanelLink, RowList, StatStrip } from '@/components/common/blocks'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { openAttendanceForm } from '@/lib/attendance'
import { fmtShort, fmtTime, isUpcoming, relativeDay, useAcademicYear } from '@/lib/dates'
import { isEligible } from '@/lib/eligibility'
import { eventTasksFor, isLate } from '@/lib/events'
import { recordOf } from '@/lib/metrics'
import { isOpen } from '@/lib/opportunities'
import { openAchievementForm } from '@/lib/record-forms'
import { isOverdue } from '@/lib/tasks'
import { comingUp } from '@/lib/upcoming'
import { useDB, useNotifications, useUpcomingReminders } from '@/store/store'
import type { Student } from '@/types'

/** One dashboard for every member student, office bearers included. */
export default function StudentDashboard({ me }: { me: Student }) {
  const db = useDB()
  const { inYear } = useAcademicYear()
  const { items, isRead } = useNotifications()
  const reminders = useUpcomingReminders()
  const record = recordOf(me.id, db, inYear)
  const open = db.activities.filter((a) => a.status === 'Approved' && isUpcoming(a.date)).sort((a, b) => a.date.localeCompare(b.date))
  const achievements = db.achievements.filter((a) => a.studentId === me.id).sort((a, b) => b.date.localeCompare(a.date))
  const tasks = [
    ...db.tasks.filter((t) => t.studentId === me.id).map((t) => ({ ...t, detail: '', to: `/tasks/${t.id}`, late: isOverdue(t) })),
    ...eventTasksFor(db, { id: me.id, manages: false }).map((t) => ({ ...t, detail: `${t.activity.title}. `, to: `/events/${t.event.id}/tasks`, late: isLate(t) })),
  ].filter((t) => t.status !== 'Done').sort((a, b) => a.due.localeCompare(b.due))
  const opportunities = db.opportunities.filter((o) => isOpen(o) && isEligible(o, me) && !o.applicants.some((a) => a.studentId === me.id))
  const unread = items.filter((n) => !isRead(n))
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={`Hello, ${me.name.split(' ')[0]}`} description="Your tasks, activities and opportunities in one place." actions={<><Button variant="outline" onClick={() => openAchievementForm(me.id)}><Award />Add achievement</Button><Button onClick={() => openAttendanceForm(me)}><KeyRound />Mark attendance</Button></>} />
      {!me.photo && (
        <div className="bg-secondary flex flex-wrap items-center justify-between gap-3 rounded-lg px-5 py-3.5">
          <p><strong>Your profile has no photo yet.</strong> Add a formal portrait so members can recognise you.</p>
          <Button size="sm" asChild><Link to="/profile"><Camera />Add photo</Link></Button>
        </div>
      )}
      <StatStrip stats={[{ label: 'Activities conducted', value: record.conducted, to: '/activities' }, { label: 'Activities attended', value: record.attended, to: '/activities' }, { label: 'Verified achievements', value: record.achievements, to: '/achievements' }, { label: 'Unread notifications', value: unread.length, to: '/reminders' }]} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="My tasks" action={<PanelLink to="/tasks">Open board</PanelLink>} className="lg:col-span-3" flush>
          <RowList rows={tasks.slice(0, 5)} empty="No open tasks." render={(t) => ({ to: t.to, title: t.title, detail: `${t.detail}Due ${fmtShort(t.due)}, ${relativeDay(t.due).toLowerCase()}`, aside: <StatusBadge status={t.late ? 'Overdue' : t.status} /> })} />
        </Panel>
        <Panel title="Opportunities for you" action={<PanelLink to="/locker">Open locker</PanelLink>} className="lg:col-span-2" flush>
          <RowList rows={opportunities.slice(0, 5)} empty="Nothing new to apply for." render={(o) => ({ to: `/locker/${o.id}`, title: o.title, detail: o.provider, aside: <span className="text-muted-foreground text-[13px]">{o.deadline ? relativeDay(o.deadline) : 'Open'}</span> })} />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Activities you can join" action={<PanelLink to="/activities">All activities</PanelLink>} className="lg:col-span-3" flush>
          <RowList rows={open.slice(0, 5)} empty="No open activities right now." render={(a) => ({ to: `/activities/${a.id}`, title: a.title, detail: `${fmtShort(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}`, aside: a.participants.some((p) => p.studentId === me.id) ? <span className="text-success text-[13px] font-medium">Registered</span> : a.conductedBy.includes(me.id) ? <span className="text-primary text-[13px] font-medium">You conduct this</span> : undefined })} />
        </Panel>
        <Panel title="Reminders" action={<PanelLink to="/reminders">See all</PanelLink>} className="lg:col-span-2" flush>
          <RowList rows={[...unread.slice(0, 3).map((n) => ({ id: n.id, title: n.title, detail: n.body, when: 'New', to: n.link })), ...reminders.slice(0, 3).map((r) => ({ id: r.id, title: r.title, detail: r.body, when: relativeDay(r.date), to: '/reminders' }))]} empty="Nothing to remember right now." render={(r) => ({ to: r.to, title: r.title, detail: r.detail, aside: <span className={r.when === 'New' ? 'text-primary font-semibold' : 'text-muted-foreground'}>{r.when}</span> })} />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Academic calendar" action={<PanelLink to="/calendar">Open calendar</PanelLink>} flush>
          <RowList rows={comingUp(db).slice(0, 5)} empty="Nothing scheduled." render={(u) => ({ to: u.to, title: u.title, detail: u.detail, aside: <span className="text-right"><span className="block font-semibold">{fmtShort(u.date)}</span><span className="text-muted-foreground block text-xs">{relativeDay(u.date)}</span></span> })} />
        </Panel>
        <Panel title="My achievements" action={<PanelLink to="/achievements">View all</PanelLink>} flush>
          <RowList rows={achievements.slice(0, 5)} empty="Add your first award, paper or certificate." render={(a) => ({ to: '/achievements', title: a.title, detail: a.issuer, aside: <StatusBadge status={a.status} /> })} />
        </Panel>
      </div>
    </div>
  )
}
