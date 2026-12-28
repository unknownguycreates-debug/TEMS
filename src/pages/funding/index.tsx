import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Columns } from '@/components/charts/charts'
import { PageHeader, Panel, RouteTabs, StatStrip } from '@/components/common/blocks'
import { DataTable, type Column } from '@/components/common/data-table'
import { RecordActions, removeRecord } from '@/components/common/record-actions'
import { StatusBadge } from '@/components/common/status-badge'
import { Button } from '@/components/ui/button'
import { FUNDING_STATUSES, FUNDING_TYPES } from '@/lib/constants'
import { daysUntil, fmtDate, fmtShort, relativeDay, useAcademicYear } from '@/lib/dates'
import { inr, inrShort, pct, sum } from '@/lib/format'
import { isFundingOpen, planned, spent, yearSummary } from '@/lib/metrics'
import { openFundingForm } from '@/lib/record-forms'
import { cn } from '@/lib/utils'
import { useCurrentUser, useDB } from '@/store/store'
import type { Funding } from '@/types'

const FUNDING_COLUMN: Column<Funding> = { header: 'Funding', cell: (f) => <span><span className="block font-medium">{f.title}</span><span className="text-muted-foreground text-xs">{f.provider}</span></span>, sort: (f) => f.title }
const TYPE_COLUMN: Column<Funding> = { header: 'Type', cell: (f) => f.type, sort: (f) => f.type }
const AMOUNT_COLUMN: Column<Funding> = { header: 'Amount', cell: (f) => inr(f.amount), sort: (f) => f.amount, align: 'right' }
const DEADLINE_COLUMN: Column<Funding> = { header: 'Deadline', cell: (f) => <span className="whitespace-nowrap">{fmtDate(f.deadline)}{isFundingOpen(f) && <span className={cn('block text-xs', daysUntil(f.deadline) <= 7 ? 'text-destructive font-semibold' : 'text-muted-foreground')}>{relativeDay(f.deadline)}</span>}</span>, sort: (f) => f.deadline }

/** Students see what is posted and whether it is open. Money received, spending and budgets stay with the Faculty Advisor. */
export default function FundingPage({ view = 'funding' }: { view?: 'funding' | 'budgets' }) {
  return useCurrentUser().manages ? <ManageFunding view={view} /> : <StudentFunding />
}

function StudentFunding() {
  const { funding } = useDB()
  const navigate = useNavigate()
  const { inYear } = useAcademicYear()
  const rows = funding.filter((f) => inYear(f.deadline) || isFundingOpen(f)).sort((a, b) => Number(isFundingOpen(b)) - Number(isFundingOpen(a)) || a.deadline.localeCompare(b.deadline))
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Funding" description="Grants and sponsors posted by the Faculty Advisor. Open one to see who can apply and where." />
      <Panel flush>
        <DataTable
          rows={rows}
          search={(f) => `${f.title} ${f.provider}`}
          searchLabel="Search funding"
          filters={[{ label: 'Status', options: ['Open', 'Closed'], match: (f, v) => isFundingOpen(f) === (v === 'Open') }, { label: 'Type', options: FUNDING_TYPES, match: (f, v) => f.type === v }]}
          empty={{ title: 'No funding posted yet' }}
          onRowClick={(f) => navigate(`/funding/${f.id}`)}
          columns={[FUNDING_COLUMN, TYPE_COLUMN, AMOUNT_COLUMN, DEADLINE_COLUMN, { header: 'Status', cell: (f) => <StatusBadge status={isFundingOpen(f) ? 'Open' : 'Closed'} />, sort: (f) => Number(!isFundingOpen(f)) }]}
        />
      </Panel>
    </div>
  )
}

function ManageFunding({ view }: { view: 'funding' | 'budgets' }) {
  const db = useDB()
  const navigate = useNavigate()
  const { inYear } = useAcademicYear()
  const y = yearSummary(db, inYear)
  const budgeted = y.activities.filter((a) => a.budget.length)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Funding" description="Money for the branch itself: grants, sponsors and institute funds, and how it is spent on activities." actions={<Button onClick={() => openFundingForm()}><Plus />Add funding</Button>} />
      <StatStrip stats={[{ label: 'Open to apply', value: y.funding.filter((f) => isFundingOpen(f)).length }, { label: 'Received', value: inrShort(y.received) }, { label: 'Used', value: inrShort(y.used), note: `${pct(y.used, y.received)}% of received` }, { label: 'Activity budgets', value: inrShort(sum(budgeted, planned)), note: `${inrShort(sum(budgeted, spent))} spent` }]} />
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
              FUNDING_COLUMN, TYPE_COLUMN, AMOUNT_COLUMN, DEADLINE_COLUMN,
              { header: 'Status', cell: (f) => <StatusBadge status={f.status} />, sort: (f) => FUNDING_STATUSES.indexOf(f.status) },
            ]}
            rowActions={(f) => <RecordActions name={f.title} onEdit={() => openFundingForm(f)} onDelete={() => removeRecord('funding', f.id, f.title)} />}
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
