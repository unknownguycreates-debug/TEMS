import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Columns } from '@/components/charts/charts'
import { PageHeader, Panel, RouteTabs, StatStrip } from '@/components/common/blocks'
import { DataTable } from '@/components/common/data-table'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { FUNDING_STATUSES, FUNDING_TYPES } from '@/lib/constants'
import { daysUntil, fmtDate, fmtShort, isUpcoming, relativeDay, useAcademicYear } from '@/lib/dates'
import { inr, inrShort, pct, sum } from '@/lib/format'
import { planned, spent, yearSummary } from '@/lib/metrics'
import { openFundingForm } from '@/lib/record-forms'
import { cn } from '@/lib/utils'
import { useCurrentUser, useDB } from '@/store/store'

export default function FundingPage({ view = 'funding' }: { view?: 'funding' | 'budgets' }) {
  const db = useDB()
  const manage = useCurrentUser().manages
  const navigate = useNavigate()
  const { inYear } = useAcademicYear()
  const y = yearSummary(db, inYear)
  const budgeted = y.activities.filter((a) => a.budget.length)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Funding" description="Money for the branch itself: grants, sponsors and institute funds, and how it is spent on activities." actions={manage && <Button onClick={() => openFundingForm()}><Plus />Add funding</Button>} />
      <StatStrip stats={[{ label: 'Open to apply', value: y.funding.filter((f) => f.status === 'Open' && isUpcoming(f.deadline)).length }, { label: 'Received', value: inrShort(y.received) }, { label: 'Used', value: inrShort(y.used), note: `${pct(y.used, y.received)}% of received` }, { label: 'Activity budgets', value: inrShort(sum(budgeted, planned)), note: `${inrShort(sum(budgeted, spent))} spent` }]} />
      <RouteTabs label="Funding views" tabs={[{ to: '/funding', label: 'Grants and sponsors', end: true }, { to: '/funding/budgets', label: 'Activity budgets' }]} />
      {view === 'funding' ? (
        <Panel flush>
          <DataTable
            rows={y.funding}
            search={(f) => `${f.title} ${f.provider}`}
            searchLabel="Search funding"
            filters={[{ label: 'Status', options: FUNDING_STATUSES, match: (f, v) => f.status === v }, { label: 'Type', options: FUNDING_TYPES, match: (f, v) => f.type === v }]}
            empty={{ title: 'No funding this year' }}
            onRowClick={(f) => navigate(`/funding/${f.id}`)}
            columns={[
              { header: 'Funding', cell: (f) => <span><span className="block font-medium">{f.title}</span><span className="text-muted-foreground text-xs">{f.provider}</span></span>, sort: (f) => f.title },
              { header: 'Type', cell: (f) => f.type, sort: (f) => f.type },
              { header: 'Amount', cell: (f) => inr(f.amount), sort: (f) => f.amount, align: 'right' },
              { header: 'Deadline', cell: (f) => <span className="whitespace-nowrap">{fmtDate(f.deadline)}{isUpcoming(f.deadline) && <span className={cn('block text-xs', daysUntil(f.deadline) <= 7 ? 'text-destructive font-semibold' : 'text-muted-foreground')}>{relativeDay(f.deadline)}</span>}</span>, sort: (f) => f.deadline },
              { header: 'Status', cell: (f) => <StatusBadge status={f.status} />, sort: (f) => FUNDING_STATUSES.indexOf(f.status) },
            ]}
            rowActions={manage ? (f) => <RecordActions name={f.title} onEdit={() => openFundingForm(f)} onDelete={() => removeRecord('funding', f.id, f.title)} /> : undefined}
          />
        </Panel>
      ) : (
        <>
          <Panel title="Planned and actual by activity" description="In date order">
            <Columns data={budgeted.map((a) => ({ activity: fmtShort(a.date), planned: planned(a), actual: spent(a) }))} x="activity" series={[{ key: 'planned', label: 'Planned', color: 'var(--chart-muted)' }, { key: 'actual', label: 'Actual', color: 'var(--chart-1)' }]} label="Planned and actual spending by activity" format={inrShort} height={260} />
          </Panel>
          <Panel flush>
            <DataTable
              rows={budgeted}
              onRowClick={(a) => navigate(`/activities/${a.id}`)}
              columns={[
                { header: 'Activity', cell: (a) => <span className="font-medium">{a.title}</span>, sort: (a) => a.title },
                { header: 'Date', cell: (a) => fmtDate(a.date), sort: (a) => a.date },
                { header: 'Planned', cell: (a) => inr(planned(a)), sort: planned, align: 'right' },
                { header: 'Actual', cell: (a) => inr(spent(a)), sort: spent, align: 'right' },
              ]}
            />
          </Panel>
        </>
      )}
    </div>
  )
}
