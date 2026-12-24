import { useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { Person } from '@/components/common/blocks'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DEMO_STUDENT_IDS } from '@/data/seed'
import { FACULTY_LABEL } from '@/lib/constants'
import { positionsOf } from '@/lib/metrics'
import { cn } from '@/lib/utils'
import { signIn, useCurrentUser, useDB } from '@/store/store'
import type { Session } from '@/types'

let open = false
const listeners = new Set<() => void>()
export const setSwitcherOpen = (next: boolean) => {
  open = next
  listeners.forEach((l) => l())
}

/** Demo control: see the portal as the other stakeholder, or as another member. */
export function DemoSwitcher() {
  const isOpen = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => open)
  const db = useDB()
  const user = useCurrentUser()
  const navigate = useNavigate()
  const go = (session: Session) => {
    signIn(session)
    setSwitcherOpen(false)
    navigate('/dashboard')
  }
  const option = (active: boolean) => cn('focus-visible:ring-ring flex w-full items-center rounded-md border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2', active ? 'border-primary bg-secondary' : 'hover:bg-muted')
  const [staff] = db.staff
  return (
    <Dialog open={isOpen} onOpenChange={setSwitcherOpen}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>Switch demo user</DialogTitle>
          <DialogDescription>See the portal the way someone else does.</DialogDescription>
        </DialogHeader>
        <button type="button" className={option(user.stakeholder === 'faculty')} onClick={() => go({ stakeholder: 'faculty', studentId: '' })}><Person name={staff.name} photo={staff.photo} detail={FACULTY_LABEL} /></button>
        <h3 className="font-semibold">Member students</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {db.students.filter((s) => DEMO_STUDENT_IDS.includes(s.id)).map((s) => (
            <button key={s.id} type="button" className={option(user.id === s.id)} onClick={() => go({ stakeholder: 'student', studentId: s.id })}>
              <Person name={s.name} photo={s.photo} detail={positionsOf(s.id, db).map((p) => p.name).join(', ') || 'No position'} />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
