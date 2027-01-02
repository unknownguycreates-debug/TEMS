import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { BACKEND } from '@/lib/api'
import { act } from '@/lib/records'
import { store } from '@/store/store'
import type { Achievement } from '@/types'

const decide = async (a: Achievement, status: 'Verified' | 'Rejected' | 'Archived', remark: string) => {
  const done = { Verified: 'Achievement verified', Rejected: 'Sent back to the student', Archived: 'Achievement archived' }[status]
  if (BACKEND && status === 'Archived') return void act('PUT', `/achievements/${a.id}/archive`, done, { reason: remark })
  if (BACKEND) return void act('PUT', `/achievements/${a.id}/decision`, done, { verified: status === 'Verified', remark })
  store.update('achievements', a.id, { status, remark })
  store.notify({ title: status === 'Rejected' ? 'Achievement needs changes' : done, body: `${a.title}. ${remark}`, audience: a.studentId, link: '/achievements' })
  toast.success(done)
}

/** What the Faculty Advisor can do with an achievement. A verified one is corrected by its student, or archived. */
export function VerifyActions({ achievement: a }: { achievement: Achievement }) {
  const reject = () =>
    openForm({ title: 'Send back for changes', submitLabel: 'Send back', fields: [{ name: 'remark', label: a.status === 'Verified' ? 'What should be corrected?' : 'What is missing?', type: 'textarea' }], onSubmit: (v) => decide(a, 'Rejected', v.remark) })
  const archive = () =>
    openForm({ title: `Archive "${a.title}"?`, description: 'It leaves the profile, counts and reports. The student sees the reason, and you can restore it later.', submitLabel: 'Archive', fields: [{ name: 'remark', label: 'Reason', type: 'textarea' }], onSubmit: (v) => decide(a, 'Archived', v.remark) })
  if (a.status === 'Rejected') return null
  if (a.status === 'Archived') return <Button size="sm" variant="outline" onClick={() => decide(a, 'Verified', 'Restored')}>Restore</Button>
  if (a.status === 'Verified')
    return (
      <>
        <Button size="sm" variant="ghost" onClick={reject}>Send back</Button>
        <Button size="sm" variant="ghost" onClick={archive}>Archive</Button>
      </>
    )
  return (
    <>
      <Button size="sm" variant="ghost" onClick={reject}>Send back</Button>
      <Button size="sm" variant="outline" onClick={() => decide(a, 'Verified', 'Evidence checked')}>Verify</Button>
    </>
  )
}
