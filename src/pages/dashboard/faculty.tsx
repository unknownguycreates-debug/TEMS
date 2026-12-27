import { Download, Eye, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Columns, RankedBars } from '@/components/charts/charts'
import { Meter, PageHeader, Panel, PanelLink, RowList, StatStrip } from '@/components/common/blocks'
import { MessagesPanel } from '@/components/common/messages-panel'
import { ReportDialog, savePdf } from '@/components/common/report-dialog'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtShort, relativeDay, useAcademicYear } from '@/lib/dates'
import type { ReportData } from '@/lib/export'
import { inr, inrShort, pct, plural } from '@/lib/format'
import { achievementsByType, activitiesByMonth, recordOf, used, yearSummary } from '@/lib/metrics'
import { openActivityForm } from '@/lib/record-forms'
import { buildReports } from '@/lib/reports'
import { comingUp } from '@/lib/upcoming'
import { useDB, useStudentLookup } from '@/store/store'

export default function FacultyDashboard() {
  const db = useDB()
  const navigate = useNavigate()
  const { name } = useStudentLookup()
  const { ay, label, inYear } = useAcademicYear()
  const [preview, setPreview] = useState<ReportData | null>(null)
  const y = yearSummary(db, inYear)
  const reports = buildReports(db, label, inYear)
  const waiting = [
    ...db.activities.filter((a) => a.status === 'Proposed').map((a) => ({ id: a.id, title: a.title, detail: `Activity proposed for ${fmtShort(a.date)}`, to: `/activities/${a.id}`, status: 'Proposed' })),
    ...db.achievements.filter((a) => a.status === 'Pending').map((a) => ({ id: a.id, title: a.title, detail: `Achievement by ${name(a.studentId)}`, to: '/achievements', status: 'Pending' })),
    ...db.funding.filter((f) => f.status === 'Applied').map((f) => ({ id: f.id, title: f.title, detail: `Funding of ${inr(f.amount)}`, to: `/funding/${f.id}`, status: 'Applied' })),
  ]
  const active = db.students.map((s) => { const r = recordOf(s.id, db, inYear); return { name: s.name, total: r.conducted + r.attended + r.achievements } }).sort((a, b) => b.total - a.total).slice(0, 6)
  const filled = db.positions.filter((p) => p.holderId).length
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title="Branch overview"
        description={waiting.length ? `${plural(waiting.length, 'item')} waiting for your decision.` : 'Nothing is waiting for your decision.'}
        actions={<><Button variant="outline" onClick={() => savePdf(reports[0])}><Download />Annual report</Button><Button onClick={() => openActivityForm({ onDone: (id) => navigate(`/activities/${id}`) })}><Plus />Add activity</Button></>}
      />
      <StatStrip
        stats={[
          { label: 'Member students', value: db.students.length, to: '/members' },
          { label: 'Positions filled', value: `${filled} of ${db.positions.length}`, to: '/positions' },
          { label: 'Activities conducted', value: y.conducted.length, note: `${y.activities.length - y.conducted.length} more planned`, to: '/activities' },
          { label: 'Achievements', value: y.verified.length, note: 'Verified this year', to: '/achievements' },
          { label: 'Funding received', value: inrShort(y.received), note: `${pct(y.used, y.received)}% used`, to: '/funding' },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel title="Waiting for you" className="lg:col-span-3" flush>
          <RowList rows={waiting} empty="You are up to date." render={(w) => ({ to: w.to, title: w.title, detail: w.detail, aside: <StatusBadge status={w.status} /> })} />
        </Panel>
        <MessagesPanel className="lg:col-span-2" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Activities by month" description={`Conducted and still planned, ${label}`}>
          <Columns stacked data={activitiesByMonth(y.activities, ay)} x="month" series={[{ key: 'conducted', label: 'Conducted' }, { key: 'planned', label: 'Planned', color: 'var(--chart-muted)' }]} label="Activities by month" />
        </Panel>
        <Panel title="Coming up" action={<PanelLink to="/calendar">Open calendar</PanelLink>} flush>
          <RowList rows={comingUp(db).slice(0, 6)} empty="Nothing scheduled." render={(u) => ({ to: u.to, title: u.title, detail: u.detail, aside: <span className="text-right"><span className="block font-semibold">{fmtShort(u.date)}</span><span className="text-muted-foreground block text-xs">{relativeDay(u.date)}</span></span> })} />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Achievements by type" action={<PanelLink to="/achievements">All</PanelLink>}>
          <RankedBars data={achievementsByType(y.verified).map((a) => ({ type: a.type, count: a.count }))} x="type" series={[{ key: 'count', label: 'Verified' }]} label="Verified achievements by type" />
        </Panel>
        <Panel title="Most active members" description="Activities conducted, attended and achievements" action={<PanelLink to="/members">All members</PanelLink>}>
          <RankedBars data={active} x="name" series={[{ key: 'total', label: 'Total' }]} label="Most active members" />
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Funds in use" action={<PanelLink to="/funding">All funding</PanelLink>}>
          <ul className="grid gap-5">
            {y.funding.filter((f) => f.received).map((f) => <li key={f.id}><p className="font-medium">{f.title}</p><Meter className="mt-2" label={`${f.title} used`} value={pct(used(f), f.received)} /><p className="text-muted-foreground mt-1 text-[13px]">{inr(used(f))} of {inr(f.received)}</p></li>)}
            {!y.received && <li className="text-muted-foreground">No funds received this year.</li>}
          </ul>
        </Panel>
        <Panel title="Reports" description="Preview, then save as PDF or CSV" flush>
          <RowList rows={reports} empty="" render={(r) => ({ title: r.title, aside: <Button variant="outline" size="sm" aria-label={`Preview ${r.title}`} onClick={() => setPreview(r)}><Eye />Preview</Button> })} />
        </Panel>
      </div>
      <ReportDialog report={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
