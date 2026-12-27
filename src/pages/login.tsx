import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo, PartnerLogos } from '@/components/layout/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DEMO_STUDENT_ID } from '@/data/seed'
import { FACULTY_LABEL, PORTAL_NAME, STUDENT_LABEL } from '@/lib/constants'
import { clean } from '@/lib/attendance'
import { eventsFor } from '@/lib/events'
import { cn } from '@/lib/utils'
import { signIn, useDB } from '@/store/store'
import type { Stakeholder } from '@/types'

/** Event login is a member's own login that opens their event dashboard first. */
type LoginChoice = Stakeholder | 'event'

const PILLARS = [
  ['Plan.', 'The academic calendar and every branch activity in one place.'],
  ['Execute.', 'Positions with clear responsibilities, and reminders before each deadline.'],
  ['Track.', 'Activities conducted and attended, and how funds are used.'],
  ['Grow.', 'A profile for each member with verified achievements.'],
]
const LOGINS: { id: LoginChoice; title: string; detail: string }[] = [
  { id: 'faculty', title: FACULTY_LABEL, detail: 'Oversee the branch, approve activities and verify records.' },
  { id: 'student', title: STUDENT_LABEL, detail: 'Your profile, activities, achievements and reminders.' },
  { id: 'event', title: 'Event login', detail: 'For members the Faculty Advisor added to an event team.' },
]

export default function Login() {
  const navigate = useNavigate()
  const db = useDB()
  const [who, setWho] = useState<LoginChoice>('faculty')
  const [collegeId, setCollegeId] = useState(() => db.students.find((s) => s.id === DEMO_STUDENT_ID)?.enrollment ?? '')
  const [error, setError] = useState('')
  const enterEvent = () => {
    const student = db.students.find((s) => clean(s.enrollment) === clean(collegeId))
    if (!student) return setError('No member has this college ID.')
    const open = eventsFor(db, { id: student.id, manages: false })
    if (!open.length) return setError('You are not on the team of an open event. Ask the Faculty Advisor to add you, or use the Member Student login.')
    signIn({ stakeholder: 'student', studentId: student.id })
    navigate(open.length === 1 ? `/events/${open[0].id}` : '/events')
  }
  const enter = () => {
    if (who === 'event') return enterEvent()
    signIn({ stakeholder: who, studentId: who === 'student' ? DEMO_STUDENT_ID : '' })
    navigate('/dashboard')
  }
  const row = (active: boolean) => cn('has-focus-visible:ring-ring flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 transition-colors has-focus-visible:ring-2', active ? 'border-primary bg-secondary' : 'bg-card hover:bg-muted')

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="bg-navy hidden flex-col justify-between p-12 text-white lg:flex xl:p-16">
        <h1 className="max-w-md text-4xl leading-tight font-semibold tracking-tight">{PORTAL_NAME}</h1>
        <dl className="max-w-md">
          {PILLARS.map(([word, text]) => (
            <div key={word} className="grid grid-cols-[7rem_1fr] items-baseline gap-4 border-t border-white/15 py-4">
              <dt className="text-xl font-semibold">{word}</dt>
              <dd className="text-white/75">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <main className="bg-card flex flex-col px-5 py-8 sm:px-10 lg:px-16">
        <Logo name="tems" className="h-20 self-start sm:h-24" />
        <form className="my-auto w-full max-w-lg py-8" onSubmit={(e) => (e.preventDefault(), enter())}>
          <h1 className="text-xl font-semibold lg:hidden">{PORTAL_NAME}</h1>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight lg:mt-0">Sign in to the demo</h2>
          <p className="text-muted-foreground mt-1">Choose who you are. No password is needed for this prototype.</p>
          <fieldset className="mt-6 grid gap-2">
            <legend className="sr-only">Stakeholder</legend>
            {LOGINS.map((s) => (
              <label key={s.id} className={row(who === s.id)}>
                <input type="radio" name="stakeholder" className="accent-primary size-4 outline-none" checked={who === s.id} onChange={() => (setWho(s.id), setError(''))} />
                <span><span className="block font-semibold">{s.title}</span><span className="text-muted-foreground block text-[13px]">{s.detail}</span></span>
              </label>
            ))}
          </fieldset>
          {who === 'event' && (
            <div className="mt-5 grid gap-2">
              <Label htmlFor="college-id">College ID</Label>
              <Input id="college-id" value={collegeId} autoComplete="off" aria-invalid={!!error} aria-describedby="college-id-note" onChange={(e) => (setCollegeId(e.target.value), setError(''))} />
              <p id="college-id-note" role={error ? 'alert' : undefined} className={cn('text-[13px]', error ? 'text-destructive' : 'text-muted-foreground')}>{error || 'Filled in with a sample member. Any member on an event team can use their own.'}</p>
            </div>
          )}
          <Button type="submit" size="lg" className="mt-6 w-full">{who === 'event' ? 'Open event dashboard' : 'Enter portal'}<ArrowRight /></Button>
        </form>
        <footer>
          <PartnerLogos />
          <p className="text-muted-foreground mt-4 text-xs">Student branch prototype with sample data. This is not an official IEEE product.</p>
        </footer>
      </main>
    </div>
  )
}
