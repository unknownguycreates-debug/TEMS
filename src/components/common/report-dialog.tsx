import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Facts } from '@/components/common/blocks'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { downloadCsv, downloadPdf, type ReportData } from '@/lib/export'

export const saveCsv = (r: ReportData) => (downloadCsv(r), toast.success(`${r.title} saved as CSV`))
export const savePdf = (r: ReportData) =>
  toast.promise(downloadPdf(r), { loading: 'Preparing PDF', success: `${r.title} saved as PDF`, error: 'The PDF could not be created. Try the CSV instead.' })

export function ReportDialog({ report, onClose }: { report: ReportData | null; onClose: () => void }) {
  return (
    <Dialog open={!!report} onOpenChange={(o) => !o && onClose()}>
      {report && (
        <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-4xl">
          <DialogHeader className="border-b px-6 py-4 text-left">
            <DialogTitle>{report.title}</DialogTitle>
            <DialogDescription>{report.period}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="px-6 py-5"><Facts columns={3} items={report.summary} /></div>
            {report.rows.length ? (
              <Table className="border-t">
                <TableHeader><TableRow>{report.columns.map((c) => <TableHead key={c} className="text-muted-foreground px-4 first:pl-6">{c}</TableHead>)}</TableRow></TableHeader>
                <TableBody>{report.rows.map((r, i) => <TableRow key={i}>{r.map((v, k) => <TableCell key={k} className="px-4 first:pl-6">{v}</TableCell>)}</TableRow>)}</TableBody>
              </Table>
            ) : <p className="text-muted-foreground border-t px-6 py-8">No records in this period.</p>}
          </div>
          <div className="flex justify-end gap-2 border-t px-6 py-4">
            <Button variant="outline" onClick={() => saveCsv(report)}><Download />CSV</Button>
            <Button onClick={() => savePdf(report)}><Download />PDF</Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}
