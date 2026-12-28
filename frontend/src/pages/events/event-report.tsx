import { Download, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Donut, RankedBars } from '@/components/charts/charts'
import { FeedbackPanel } from '@/components/common/activity-feedback'
import { Facts, PageHeader, Panel, RowList, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { AttachedFiles } from '@/components/common/file-upload'
import { removeRecord } from '@/components/common/record-actions'
import { saveCsv, savePdf } from '@/components/common/report-dialog'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate } from '@/lib/dates'
import { eventReportData, turnoutOf } from '@/lib/events'
import { inr } from '@/lib/format'
import { NotFound } from '@/pages/not-found'
import { useDB } from '@/store/store'

/** What happened at one event. It does not depend on the dashboard, which can be deleted. */
export default function EventReport() {
  const { id } = useParams()
  const db = useDB()
  const navigate = useNavigate()
  const r = db.eventReports.find((x) => x.id === id)
  if (!r) return <NotFound what="event report" />
  const activity = db.activities.find((a) => a.id === r.activityId)
  const dashboard = db.events.find((e) => e.activityId === r.activityId)
  const data = eventReportData(r, activity?.feedback ?? [])
  const present = r.members.filter((m) => m.attendance === 'Present')
  const departments = [...new Set(present.map((m) => m.department))].map((department) => ({ department, count: present.filter((m) => m.department === department).length })).sort((a, b) => b.count - a.count)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader
        title={r.title}
        description={`${data.period}. Closed on ${fmtDate(r.closedOn)}.`}
        actions={
          <>
            {dashboard && <Button variant="outline" asChild><Link to={`/events/${dashboard.id}`}>Open dashboard</Link></Button>}
            <Button variant="outline" onClick={() => saveCsv(data)}><Download />CSV</Button>
            <Button onClick={() => savePdf(data)}><Download />PDF</Button>
            <Button variant="outline" size="icon" aria-label="Delete report" onClick={() => removeRecord('eventReports', r.id, `${r.title} report`, () => navigate('/event-reports'))}><Trash2 /></Button>
          </>
        }
      />
      <StatStrip stats={[{ label: 'Registered', value: r.members.length, note: `of ${r.seats} seats` }, { label: 'Turnout', value: `${turnoutOf(r)}%`, note: `${present.length} present` }, { label: 'Tasks done', value: `${r.tasks.filter((t) => t.status === 'Done').length} of ${r.tasks.length}` }, { label: 'Spent', value: inr(r.spent), note: `of ${inr(r.planned)} planned` }]} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Turnout">
          <Donut data={[{ name: 'Present', value: present.length }, { name: 'Absent', value: r.members.length - present.length, color: 'var(--chart-muted)' }]} label="Present and absent" center={{ value: `${turnoutOf(r)}%`, label: 'present' }} />
        </Panel>
        <Panel title="Members present by department">
          {departments.length ? <RankedBars data={departments} x="department" series={[{ key: 'count', label: 'Present' }]} label="Members present by department" /> : <p className="text-muted-foreground">Nobody was marked present.</p>}
        </Panel>
        <Panel title="Event tasks" flush>
          <RowList rows={r.tasks.map((t, i) => ({ ...t, id: String(i) }))} empty="No event tasks were added." render={(t) => ({ title: t.title, detail: t.by, aside: <StatusBadge status={t.status} /> })} />
        </Panel>
        <Panel title="Event team and files">
          <Facts columns={1} items={[['Team', r.team.join(', ') || 'None'], ['Updates posted', String(r.updates)]]} />
          <AttachedFiles files={r.files} className="mt-4" />
        </Panel>
      </div>
      {activity && <FeedbackPanel activity={activity} />}
      <Panel title="Members" flush>
        <DataTable
          rows={r.members.map((m, i) => ({ ...m, id: String(i) }))}
          search={(m) => m.name}
          searchLabel="Search members"
          filters={[{ label: 'Attendance', options: ['Present', 'Absent'], match: (m, v) => m.attendance === v }]}
          empty={{ title: 'Nobody registered' }}
          columns={[
            { header: 'Member', cell: (m) => <span className="font-medium">{m.name}</span>, sort: (m) => m.name },
            { header: 'Department', cell: (m) => m.department, sort: (m) => m.department },
            { header: 'Attendance', cell: (m) => <StatusBadge status={m.attendance} />, sort: (m) => m.attendance },
          ]}
        />
      </Panel>
    </div>
  )
}
