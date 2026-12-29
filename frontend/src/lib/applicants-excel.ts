import { answersOf } from '@/lib/applications'
import { fmtDate, today } from '@/lib/dates'
import type { Database, Opportunity } from '@/types'

/** One row per application. The Excel library loads only when someone downloads a file. */
export async function downloadApplicants(o: Opportunity, { students }: Database) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const rows = o.applicants.flatMap((a) => {
    const student = students.find((s) => s.id === a.studentId)
    return student ? [{ ...a, student }] : []
  })
  const questions = [...new Set(rows.flatMap((r) => answersOf(r).map((a) => a.question)))]
  type Row = (typeof rows)[number]
  const column = (title: string, width: number, value: (r: Row) => string | number) => ({
    header: { value: title, fontWeight: 'bold' as const, backgroundColor: '#eaf3f9' }, width,
    cell: (r: Row) => ({ value: value(r), wrap: true, alignVertical: 'top' as const }),
  })
  const columns = [
    column('Name', 24, (r) => r.student.name),
    column('College ID', 16, (r) => r.student.enrollment),
    column('Department', 22, (r) => r.student.department),
    column('Year', 8, (r) => r.student.year),
    column('Email', 36, (r) => r.student.email),
    column('Phone', 18, (r) => r.student.phone),
    ...questions.map((q) => column(q, 40, (r) => answersOf(r).find((a) => a.question === q)?.answer ?? '')),
    column('Documents', 34, (r) => r.files.map((f) => f.name).join(', ')),
    column('Date applied', 16, (r) => fmtDate(r.date)),
    column('Status', 16, (r) => r.status),
  ]
  await writeExcelFile(rows, { columns, sheet: 'Applicants', stickyRowsCount: 1 }).toFile(`applicants-${o.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}-${today()}.xlsx`)
}
