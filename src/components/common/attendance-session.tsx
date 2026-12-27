import { ExternalLink, Maximize2, QrCode, RefreshCw } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Panel } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { checkInLink, endSession, startSession } from '@/lib/attendance'
import { plural } from '@/lib/format'
import { present } from '@/lib/metrics'
import type { Activity } from '@/types'

/** The Faculty Advisor starts a session here and shows its code to the room. */
export function AttendanceSession({ activity: a }: { activity: Activity }) {
  const [large, setLarge] = useState(false)
  const code = a.attendanceCode
  if (!code)
    return (
      <Panel title="Attendance by QR code" description="Members scan a code and enter their college ID to be marked present.">
        <Button disabled={!a.participants.length} onClick={() => startSession(a)}><QrCode />Start attendance session</Button>
        {!a.participants.length && <p className="text-muted-foreground mt-2 text-[13px]">Register at least one member first.</p>}
      </Panel>
    )

  const link = checkInLink(code)
  const waiting = a.participants.filter((p) => p.attendance === 'Pending').length
  const count = `${present(a)} of ${a.participants.length} present`
  const end = () =>
    confirmAction({
      title: 'End the attendance session?', confirmLabel: 'End session',
      body: `The code stops working.${waiting ? ` ${plural(waiting, 'member')} who did not check in will be marked absent.` : ''} You can still change anyone's attendance.`,
      onConfirm: () => (endSession(a), toast.success('Attendance session ended')),
    })
  const qr = (size: string) => <QRCodeSVG value={link} marginSize={3} title={`QR code for ${a.title}`} className={`${size} rounded-md border bg-white`} />
  return (
    <Panel title="Attendance session is open" description="Show this to the room. Members scan it, or type the code, and enter their college ID.">
      <div className="flex flex-wrap items-start gap-6">
        {qr('size-44')}
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-muted-foreground text-[13px]">Session code</p>
          <p className="text-3xl font-semibold tracking-[0.2em]">{code}</p>
          <p className="mt-2 font-medium" aria-live="polite">{count}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setLarge(true)}><Maximize2 />Show large</Button>
            <Button size="sm" variant="outline" asChild><a href={link} target="_blank" rel="noopener"><ExternalLink />Open check-in page</a></Button>
            <Button size="sm" variant="outline" onClick={() => (startSession(a), toast.success('New code ready. The earlier one no longer works.'))}><RefreshCw />New code</Button>
            <Button size="sm" variant="outline" onClick={end}>End session</Button>
          </div>
          <p className="text-muted-foreground mt-4 text-[13px]">In this demo, phones cannot reach this session. Use "Open check-in page" on this computer to try it.</p>
        </div>
      </div>
      <Dialog open={large} onOpenChange={setLarge}>
        <DialogContent className="max-h-[95dvh] justify-items-center overflow-y-auto text-center sm:max-w-2xl">
          <DialogTitle className="text-2xl">{a.title}</DialogTitle>
          <DialogDescription className="text-base">Scan to mark your attendance, then enter your college ID.</DialogDescription>
          {qr('size-[min(28rem,60dvh,75vw)]')}
          <p className="text-4xl font-semibold tracking-[0.2em]">{code}</p>
          <p className="text-lg">{count}</p>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
