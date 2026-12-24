import { fmtDate } from '@/lib/dates'
import type { ReportData } from '@/lib/export'
import { inr, pct } from '@/lib/format'
import { planned, positionsOf, present, recordOf, spent, used, yearSummary } from '@/lib/metrics'
import type { Database } from '@/types'

/** Downloadable reports, built live from the records of one academic year. */
export function buildReports(db: Database, label: string, inYear: (iso: string) => boolean): ReportData[] {
  const y = yearSummary(db, inYear)
  const name = (id: string) => db.students.find((s) => s.id === id)?.name ?? 'Unassigned'
  const period = `Academic year ${label}`
  return [
    {
      id: 'annual', title: 'Annual activity report', description: 'Every activity with who conducted it and who came.', period,
      summary: [['Activities conducted', String(y.conducted.length)], ['Still planned', String(y.activities.length - y.conducted.length)], ['Members who took part', String(y.tookPart)], ['Achievements verified', String(y.verified.length)], ['Funds received', inr(y.received)]],
      columns: ['Activity', 'Date', 'Status', 'Conducted by', 'Registered', 'Present'],
      rows: y.activities.map((a) => [a.title, fmtDate(a.date), a.status, a.conductedBy.map(name).join(', ') || 'Not set', a.participants.length, present(a)]),
    },
    {
      id: 'members', title: 'Member report', description: 'Positions, activities and achievements for each member.', period,
      summary: [['Members', String(db.students.length)], ['Positions filled', `${db.positions.filter((p) => p.holderId).length} of ${db.positions.length}`]],
      columns: ['Member', 'College ID', 'Department', 'Year', 'Position', 'Conducted', 'Attended', 'Achievements'],
      rows: db.students.map((s) => {
        const r = recordOf(s.id, db, inYear)
        return [s.name, s.enrollment, s.department, s.year, positionsOf(s.id, db).map((p) => p.name).join(', ') || 'Member', r.conducted, r.attended, r.achievements]
      }),
    },
    {
      id: 'achievements', title: 'Achievement report', description: 'Awards, publications, certificates and competition results.', period,
      summary: [['Records', String(y.achievements.length)], ['Verified', String(y.verified.length)]],
      columns: ['Member', 'Type', 'Title', 'Issued by', 'Date', 'Status'],
      rows: y.achievements.map((a) => [name(a.studentId), a.type, a.title, a.issuer, fmtDate(a.date), a.status]),
    },
    {
      id: 'funding', title: 'Funding report', description: 'Money applied for, received and used.', period,
      summary: [['Received', inr(y.received)], ['Used', `${inr(y.used)} (${pct(y.used, y.received)}%)`], ['Activity budgets planned', inr(y.activities.reduce((n, a) => n + planned(a), 0))], ['Spent on activities', inr(y.activities.reduce((n, a) => n + spent(a), 0))]],
      columns: ['Funding', 'Provider', 'Type', 'Status', 'Amount', 'Received', 'Used'],
      rows: y.funding.map((f) => [f.title, f.provider, f.type, f.status, inr(f.amount), inr(f.received), inr(used(f))]),
    },
  ]
}
