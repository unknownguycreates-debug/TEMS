import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { Button } from '@/components/ui/button'
import { BACKEND } from '@/lib/api'
import { act } from '@/lib/records'
import { store } from '@/store/store'
import type { Achievement } from '@/types'

const decide = async (a: Achievement, status: 'Verified' | 'Rejected', remark: string) => {
  const done = status === 'Verified' ? 'Achievement verified' : 'Sent back to the student'
  if (BACKEND) return void act('PUT', `/achievements/${a.id}/decision`, done, { verified: status === 'Verified', remark })
  store.update('achievements', a.id, { status, remark })
  store.notify({ title: status === 'Verified' ? 'Achievement verified' : 'Achievement needs changes', body: `${a.title}. ${remark}`, audience: a.studentId, link: '/achievements' })
  toast.success(done)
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
