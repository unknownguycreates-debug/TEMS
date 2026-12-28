import { PORTAL_NAME } from '@/lib/constants'
import { fmtDate, today } from '@/lib/dates'

export interface ReportData {
  id: string
  title: string
  description: string
  period: string
  summary: [string, string][]
  columns: string[]
  rows: (string | number)[][]
}

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const fileName = (r: ReportData, ext: string) => `${r.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today()}.${ext}`

/** Quote every cell, and stop spreadsheet apps from running cells that look like formulas. */
const csvCell = (v: string | number) => {
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
  return `"${s.replace(/"/g, '""')}"`
}

export function downloadCsv(r: ReportData) {
  const lines = [r.columns, ...r.rows].map((row) => row.map(csvCell).join(','))
  save(new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), fileName(r, 'csv'))
}

/** The PDF library loads only when someone downloads a PDF. */
export async function downloadPdf(r: ReportData) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: r.columns.length > 5 ? 'landscape' : 'portrait' })
  // Built-in PDF fonts do not include the rupee sign.
  const safe = (v: string | number) => String(v).replace(/₹/g, 'Rs ')
  const navy: [number, number, number] = [11, 35, 65]
  doc.setFontSize(9).setTextColor(86, 104, 128).text(PORTAL_NAME, 14, 14)
  doc.setFontSize(18).setTextColor(...navy).text(r.title, 14, 24)
  doc.setFontSize(10).setTextColor(86, 104, 128).text(`${r.period}. Prepared ${fmtDate(today())}. Sample data.`, 14, 31)
  autoTable(doc, { startY: 37, body: r.summary.map((s) => s.map(safe)), theme: 'plain', styles: { fontSize: 10, cellPadding: 1.2, textColor: navy }, columnStyles: { 0: { cellWidth: 60, textColor: [86, 104, 128] } } })
  const after = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  autoTable(doc, { startY: after + 6, head: [r.columns], body: r.rows.map((row) => row.map(safe)), headStyles: { fillColor: navy }, styles: { fontSize: 9 }, alternateRowStyles: { fillColor: [245, 248, 251] } })
  doc.save(fileName(r, 'pdf'))
}
