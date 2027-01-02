import { MessagesSquare, Pencil, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Facts, Panel, Portrait, RowList } from '@/components/common/blocks'
import { ContactButtons } from '@/components/common/contact-buttons'
import { LoginAccess } from '@/components/common/login-access'
import { PhotoUpload } from '@/components/common/photo-upload'
import { ProfileLinks } from '@/components/common/profile-links'
import { StatusBadge } from '@/components/common/status-badge'
import { VerifyActions } from '@/components/common/verify-actions'
import { AttachedFiles } from '@/components/common/file-upload'
import { Button } from '@/components/ui/button'
import { savePhoto } from '@/lib/account'
import { BACKEND } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { attendedBy, conductedBy, pastPositionsOf, positionsOf } from '@/lib/metrics'
import { openAchievementForm, openOwnDetailsForm, openPositionForm, openStudentForm } from '@/lib/record-forms'
import { isOverdue } from '@/lib/tasks'
import { store, useCurrentUser, useDB } from '@/store/store'
import type { Student } from '@/types'

const byDate = <T extends { date: string }>(rows: T[]) => [...rows].sort((a, b) => b.date.localeCompare(a.date))

/** Photo, name and headline facts at the top of every profile. */
export function ProfileHeader({ name, photo, role, detail, about, links, controls, action }: { name: string; photo: string; role: string; detail: string; about: string; links?: ReactNode; controls?: ReactNode; action?: ReactNode }) {
  return (
    <section className="bg-card flex flex-col gap-6 rounded-lg border p-5 sm:flex-row sm:p-6">
      <div className="grid w-40 shrink-0 content-start gap-3">
        <Portrait name={name} photo={photo} className="rounded-md" />
        {controls}
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap content-start items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <p className="text-primary mt-1 text-base font-medium">{role}</p>
          <p className="text-muted-foreground">{detail}</p>
          {links}
        </div>
        {action}
        {about && <p className="w-full max-w-2xl text-base leading-relaxed">{about}</p>}
      </div>
    </section>
  )
}

export function ProfileView({ student: s }: { student: Student }) {
  const db = useDB()
  const user = useCurrentUser()
  const own = user.id === s.id
  const staff = user.manages
  const positions = positionsOf(s.id, db)
  const past = pastPositionsOf(s.id, db)
  const tasks = db.tasks.filter((t) => t.studentId === s.id).sort((a, b) => b.due.localeCompare(a.due))
  const conducted = byDate(conductedBy(s.id, db))
  const attended = byDate(attendedBy(s.id, db))
  const achievements = byDate(db.achievements.filter((a) => a.studentId === s.id && (a.status === 'Verified' || ((own || staff) && a.status !== 'Archived'))))
  const patch = (change: Partial<Student>) => store.update('students', s.id, change)
  return (
    <div className="grid grid-cols-1 gap-6">
      <ProfileHeader
        name={s.name} photo={s.photo} about={s.about}
        role={positions.map((p) => p.name).join(', ') || 'Member'}
        detail={`${s.department}, year ${s.year}`}
        links={<ProfileLinks person={s} className="mt-2.5" />}
        controls={(own || staff) && <PhotoUpload photo={s.photo} onChange={(photo) => (BACKEND ? savePhoto(photo, own ? undefined : s.id) : patch({ photo }))} />}
        action={staff ? <div className="flex flex-wrap gap-2">{user.chats && <Button asChild><Link to={`/messages/${s.id}`}><MessagesSquare />Message</Link></Button>}<Button variant="outline" onClick={() => openStudentForm(s)}><Pencil />Edit profile</Button></div> : own ? <Button variant="outline" onClick={() => openOwnDetailsForm(s, patch, 'Other members can see your email, phone, GitHub and LinkedIn.')}><Pencil />Edit my details</Button> : undefined}
      />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-6 lg:col-span-2">
          <Panel title="Position and responsibilities" action={staff && <Button size="sm" variant="outline" onClick={() => openPositionForm(s)}><Pencil />Change position</Button>}>
            {positions.length ? (
              <div className="grid gap-5">
                {positions.map((p) => (
                  <div key={p.id}>
                    <h3 className="font-semibold">{p.name}<span className="text-muted-foreground font-normal"> since {fmtDate(p.since)}</span></h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5">{p.duties.map((d) => <li key={d}>{d}</li>)}</ul>
                  </div>
                ))}
              </div>
            ) : <p className="text-muted-foreground">No committee position at the moment.</p>}
            {past.length > 0 && (
              <div className="mt-5 border-t pt-4">
                <h3 className="text-muted-foreground text-[13px]">Earlier positions</h3>
                <ul className="mt-1 space-y-1">{past.map((h) => <li key={h.name + h.since}><span className="font-medium">{h.name}</span><span className="text-muted-foreground">, {fmtDate(h.since)} to {fmtDate(h.until)}</span></li>)}</ul>
              </div>
            )}
          </Panel>
          <Panel title="Achievements" action={own && <Button size="sm" variant="outline" onClick={() => openAchievementForm(s.id)}><Plus />Add achievement</Button>}>
            {achievements.length ? (
              <ul className="divide-y">
                {achievements.map((a) => (
                  <li key={a.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                      <div className="min-w-0"><p className="font-medium">{a.title}</p><p className="text-muted-foreground text-[13px]">{a.type}. {a.issuer}, {fmtDate(a.date)}</p></div>
                      {staff && a.status === 'Pending' ? <div className="flex gap-1"><VerifyActions achievement={a} /></div> : (own || staff) && <StatusBadge status={a.status} />}
                    </div>
                    {a.description && <p className="mt-1.5">{a.description}</p>}
                    {staff && a.status === 'Pending' && <AttachedFiles files={a.evidence} className="mt-2" />}
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted-foreground">{own ? 'Add an award, paper, certificate or result to start your record.' : 'No verified achievements yet.'}</p>}
          </Panel>
          {(own || staff) && (
            <Panel title="Tasks" description={tasks.length ? `${tasks.filter((t) => t.status === 'Done').length} of ${tasks.length} done` : undefined} flush>
              <RowList rows={tasks} empty="No tasks assigned yet." render={(t) => ({ to: `/tasks/${t.id}`, title: t.title, detail: t.status === 'Done' ? `Accepted ${fmtDate(t.doneOn)}` : `Due ${fmtDate(t.due)}`, aside: <StatusBadge status={isOverdue(t) ? 'Overdue' : t.status} /> })} />
            </Panel>
          )}
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
            <Panel title="Activities conducted" description={`${conducted.length} in total`} flush>
              <RowList rows={conducted} empty="None conducted yet." render={(a) => ({ to: `/activities/${a.id}`, title: a.title, detail: fmtDate(a.date) })} />
            </Panel>
            <Panel title="Activities attended" description={`${attended.length} in total`} flush>
              <RowList rows={attended} empty="None attended yet." render={(a) => ({ to: `/activities/${a.id}`, title: a.title, detail: fmtDate(a.date) })} />
            </Panel>
          </div>
        </div>
        <Panel title="Details">
          <Facts columns={1} items={[
            ['Email', s.email && <a key="email" className="text-primary hover:underline" href={`mailto:${s.email}`}>{s.email}</a>],
            ['Phone', s.phone && <a key="phone" className="text-primary hover:underline" href={`tel:${s.phone.replace(/[^\d+]/g, '')}`}>{s.phone}</a>],
            ['Member since', fmtDate(s.joined)],
            ...((own || staff ? [['College ID', s.enrollment], ['IEEE member number', s.ieeeNo]] : []) as [string, string][]),
          ]} />
          {staff && <div className="mt-5"><ContactButtons student={s} /></div>}
          {staff && <LoginAccess student={s} />}
        </Panel>
      </div>
    </div>
  )
}
