import { toast } from 'sonner'
import { confirmAction } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { inviteAgain, setLoginActive } from '@/lib/account'
import { messageOf } from '@/lib/api'
import type { Student } from '@/types'

const STATES = {
  ACTIVE: 'Can sign in.',
  INVITED: 'Invited, but has not set a password yet.',
  OFF: 'Switched off. This member cannot sign in.',
}

/** For the Faculty Advisor: whether a member can sign in, and the buttons to change it. */
export function LoginAccess({ student: s }: { student: Student }) {
  if (!s.account) return null
  const run = (action: Promise<unknown>, done: string) => action.then(() => toast.success(done), (e) => toast.error(messageOf(e)))
  const switchOff = () =>
    confirmAction({
      title: `Switch off the login of ${s.name}?`, body: 'They are signed out and cannot sign in again until you switch it on. Their records stay.', confirmLabel: 'Switch off', destructive: true,
      onConfirm: () => run(setLoginActive(s.id, false), 'Login switched off'),
    })
  return (
    <div className="mt-5 border-t pt-4">
      <p className="text-muted-foreground text-[13px]">Login</p>
      <p className="mt-0.5 font-medium">{STATES[s.account]}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {s.account === 'INVITED' && <Button size="sm" variant="outline" onClick={() => run(inviteAgain(s.id), `New invite sent to ${s.email}`)}>Send invite again</Button>}
        {s.account === 'OFF'
          ? <Button size="sm" variant="outline" onClick={() => run(setLoginActive(s.id, true), 'Login switched on')}>Switch login on</Button>
          : <Button size="sm" variant="outline" onClick={switchOff}>Switch login off</Button>}
      </div>
    </div>
  )
}
