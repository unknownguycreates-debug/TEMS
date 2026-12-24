import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { store } from '@/store/store'
import type { Achievement } from '@/types'

const decide = (a: Achievement, status: 'Verified' | 'Rejected', remark: string) => {
  store.update('achievements', a.id, { status, remark })
  store.notify({ title: status === 'Verified' ? 'Achievement verified' : 'Achievement needs changes', body: `${a.title}. ${remark}`, audience: a.studentId, link: '/achievements' })
  toast.success(status === 'Verified' ? 'Achievement verified' : 'Sent back to the student')
}

export function VerifyActions({ achievement: a }: { achievement: Achievement }) {
  const reject = () =>
    openForm({ title: 'Send back for changes', submitLabel: 'Send back', fields: [{ name: 'remark', label: 'What is missing?', type: 'textarea' }], onSubmit: (v) => decide(a, 'Rejected', v.remark) })
  return (
    <>
      <Button size="sm" variant="ghost" onClick={reject}>Send back</Button>
      <Button size="sm" variant="outline" onClick={() => decide(a, 'Verified', 'Evidence checked')}>Verify</Button>
    </>
  )
}
