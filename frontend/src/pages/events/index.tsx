import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, Meter, PageHeader, Panel, RouteTabs } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { fmtDate, relativeDay } from '@/lib/dates'
import { eventsFor, openEventForm, turnoutOf } from '@/lib/events'
import { useCurrentUser, useDB } from '@/store/store'

export default function Events({ view = 'dashboards' }: { view?: 'dashboards' | 'reports' }) {
  const db = useDB()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const rows = eventsFor(db, user)
  const create = () => openEventForm({ onDone: (id) => navigate(`/events/${id}`) })
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Event dashboards" description={user.manages ? 'A temporary workspace for each event, open only to the members you choose.' : 'Events you are helping to run.'} actions={user.manages && <Button onClick={create}><Plus />Create dashboard</Button>} />
      {user.manages && <RouteTabs label="Event views" tabs={[{ to: '/events', label: 'Dashboards', end: true }, { to: '/event-reports', label: 'Reports', count: db.eventReports.length }]} />}
      {view === 'reports' ? (
        <Panel flush>
          <DataTable
            rows={[...db.eventReports].sort((a, b) => b.date.localeCompare(a.date))}
            search={(r) => r.title}
            searchLabel="Search reports"
            empty={{ title: 'No event reports yet', body: 'A report is created when you close an event.' }}
            onRowClick={(r) => navigate(`/event-reports/${r.id}`)}
            columns={[
              { header: 'Event', cell: (r) => <span className="font-medium">{r.title}</span>, sort: (r) => r.title },
              { header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.date)}</span>, sort: (r) => r.date },
              { header: 'Registered', cell: (r) => r.members.length, sort: (r) => r.members.length, align: 'right' },
              { header: 'Turnout', cell: (r) => <Meter label={`Turnout at ${r.title}`} value={turnoutOf(r)} className="w-36" />, sort: turnoutOf },
            ]}
          />
        </Panel>
      ) : rows.length ? (
        <Panel flush>
          <DataTable
            rows={rows}
            onRowClick={(r) => navigate(`/events/${r.id}`)}
            columns={[
              { header: 'Event', cell: (r) => <span className="font-medium">{r.activity.title}</span>, sort: (r) => r.activity.title },
              { header: 'Date', cell: (r) => <span className="whitespace-nowrap">{fmtDate(r.activity.date)}<span className="text-muted-foreground block text-xs">{relativeDay(r.activity.date)}</span></span>, sort: (r) => r.activity.date },
              { header: 'Team', cell: (r) => r.event.team.length, sort: (r) => r.event.team.length, align: 'right' },
              { header: 'Registered', cell: (r) => `${r.activity.participants.length} of ${r.activity.seats}`, sort: (r) => r.activity.participants.length, align: 'right' },
              { header: 'Tasks done', cell: (r) => `${r.event.tasks.filter((t) => t.status === 'Done').length} of ${r.event.tasks.length}`, align: 'right' },
              { header: 'Status', cell: (r) => <StatusBadge status={r.event.status} />, sort: (r) => r.event.status },
            ]}
          />
        </Panel>
      ) : (
        <div className="bg-card rounded-lg border"><EmptyState title="No event dashboards" body={user.manages ? 'Create one for an approved activity and choose who helps to run it.' : 'You see one here when the Faculty Advisor adds you to an event team.'} action={user.manages && <Button onClick={create}><Plus />Create dashboard</Button>} /></div>
      )}
    </div>
  )
}
