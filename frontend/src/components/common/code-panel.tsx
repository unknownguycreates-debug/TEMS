import { RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { Panel } from '@/components/common/blocks'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'

interface Props {
  title: string
  description: string
  code: string
  present: number
  total: number
  /** How many have not marked their attendance yet. */
  waiting: number
  /** Both may resolve to false when the backend refused, after saying why. */
  onNewCode: () => unknown
  onEnd: () => unknown
  action?: ReactNode
}

/** Open attendance: the code to tell members, and how many are in. Used for sessions and for events. */
export function CodePanel({ title, description, code, present, total, waiting, onNewCode, onEnd, action }: Props) {
  const run = async (action: () => unknown, done: string) => {
    if ((await action()) !== false) toast.success(done)
  }
  const end = () =>
    confirmAction({
      title: 'End the attendance session?', confirmLabel: 'End session',
      body: `The code stops working.${waiting ? ` ${plural(waiting, 'member')} who did not mark their attendance will be marked absent.` : ''} You can still change anyone's attendance.`,
      onConfirm: () => run(onEnd, 'Attendance session ended'),
    })
  return (
    <Panel title={title} description={description} action={action}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="text-muted-foreground text-[13px]">Session code</p>
          <p className="text-4xl font-semibold tracking-[0.2em]">{code}</p>
          <p className="mt-2 font-medium" aria-live="polite">{present} of {total} present</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => run(onNewCode, 'New code ready. The earlier one no longer works.')}><RefreshCw />New code</Button>
          <Button size="sm" onClick={end}>End session</Button>
        </div>
      </div>
    </Panel>
  )
}
