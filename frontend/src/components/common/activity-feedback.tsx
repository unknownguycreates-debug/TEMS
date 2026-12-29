import { Download, MessageSquare } from 'lucide-react'
import { toast } from 'sonner'
import { Panel } from '@/components/common/blocks'
import { openForm } from '@/components/common/dialogs'
import { Member } from '@/components/common/member'
import { Button } from '@/components/ui/button'
import { BACKEND } from '@/lib/api'
import { downloadCertificate } from '@/lib/certificate'
import { change } from '@/lib/records'
import { plural, sum } from '@/lib/format'
import { store, useDB } from '@/store/store'
import type { Activity, Student } from '@/types'

const RATINGS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent']

const openFeedbackForm = (a: Activity, studentId: string) => {
  const given = a.feedback.find((f) => f.studentId === studentId)
  openForm({
    title: `Feedback on ${a.title}`,
    description: 'The Faculty Advisor sees your name with your feedback.',
    submitLabel: 'Send feedback',
    values: given && { ...given, rating: String(given.rating) },
    fields: [
      { name: 'rating', label: 'How was it?', type: 'select', options: RATINGS.map((label, i) => ({ value: String(i + 1), label })).reverse() },
      { name: 'comment', label: 'What worked, and what should change?', type: 'textarea', optional: true },
    ],
    send: BACKEND ? ({ rating, comment }) => change('PUT', `/activities/${a.id}/feedback`, { rating: Number(rating), comment }) : undefined,
    onSubmit: ({ rating, comment }) => {
      if (BACKEND) return void toast.success('Thank you for your feedback')
      store.update('activities', a.id, (x) => ({ feedback: [...x.feedback.filter((f) => f.studentId !== studentId), { studentId, rating: Number(rating), comment }] }))
      toast.success('Thank you for your feedback')
    },
  })
}

/** For a member who was marked present: the certificate and the feedback form. */
export function AttendeePanel({ activity: a, student }: { activity: Activity; student: Student }) {
  const [advisor] = useDB().staff
  const given = a.feedback.some((f) => f.studentId === student.id)
  const save = () => downloadCertificate({ student: student.name, activity: a.title, date: a.date, advisor: advisor.name }).catch(() => toast.error('The certificate could not be created. Try again.'))
  return (
    <Panel title="You attended this activity" description={given ? 'Your certificate is ready. Thank you for your feedback.' : 'Your certificate is ready. Please tell us how it went.'}>
      <div className="flex flex-wrap gap-2">
        <Button onClick={save}><Download />Download certificate</Button>
        <Button variant="outline" onClick={() => openFeedbackForm(a, student.id)}><MessageSquare />{given ? 'Change feedback' : 'Give feedback'}</Button>
      </div>
    </Panel>
  )
}

/** For the Faculty Advisor, next to the report. */
export function FeedbackPanel({ activity: { feedback } }: { activity: Activity }) {
  const average = feedback.length ? (sum(feedback, (f) => f.rating) / feedback.length).toFixed(1) : ''
  return (
    <Panel title="Feedback" description={average ? `${average} out of 5 from ${plural(feedback.length, 'member')}` : undefined}>
      {feedback.length ? (
        <ul className="divide-y">
          {feedback.map((f) => (
            <li key={f.studentId} className="py-3.5 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-4"><Member id={f.studentId} /><span className="shrink-0 font-medium">{RATINGS[f.rating - 1]}, {f.rating} of 5</span></div>
              {f.comment && <p className="mt-2">{f.comment}</p>}
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">Members who were present can leave feedback here.</p>}
    </Panel>
  )
}
