import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Person } from '@/components/common/blocks'
import { Logo, PartnerLogos } from '@/components/layout/brand'
import { Button } from '@/components/ui/button'
import { DEMO_STUDENT_IDS } from '@/data/seed'
import { FACULTY_LABEL, PORTAL_NAME, STUDENT_LABEL } from '@/lib/constants'
import { positionsOf } from '@/lib/metrics'
import { cn } from '@/lib/utils'
import { signIn, useDB } from '@/store/store'
import type { Stakeholder } from '@/types'

const PILLARS = [
  ['Plan.', 'The academic calendar and every branch activity in one place.'],
  ['Execute.', 'Positions with clear responsibilities, and reminders before each deadline.'],
  ['Track.', 'Activities conducted and attended, and how funds are used.'],
  ['Grow.', 'A profile for each member with verified achievements.'],
]
const STAKEHOLDERS: { id: Stakeholder; title: string; detail: string }[] = [
  { id: 'faculty', title: FACULTY_LABEL, detail: 'Oversee the branch, approve activities and verify records.' },
  { id: 'student', title: STUDENT_LABEL, detail: 'Your profile, activities, achievements and reminders.' },
]

export default function Login() {
  const db = useDB()
  const navigate = useNavigate()
  const [who, setWho] = useState<Stakeholder>('faculty')
  const [studentId, setStudentId] = useState('s6')
  const enter = () => {
    signIn({ stakeholder: who, studentId: who === 'student' ? studentId : '' })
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
        <div className="my-auto w-full max-w-lg py-8">
          <h1 className="text-xl font-semibold lg:hidden">{PORTAL_NAME}</h1>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight lg:mt-0">Sign in to the demo</h2>
          <p className="text-muted-foreground mt-1">Choose who you are. No password is needed for this prototype.</p>
          <fieldset className="mt-6 grid gap-2">
            <legend className="sr-only">Stakeholder</legend>
            {STAKEHOLDERS.map((s) => (
              <label key={s.id} className={row(who === s.id)}>
                <input type="radio" name="stakeholder" className="accent-primary size-4 outline-none" checked={who === s.id} onChange={() => setWho(s.id)} />
                <span><span className="block font-semibold">{s.title}</span><span className="text-muted-foreground block text-[13px]">{s.detail}</span></span>
              </label>
            ))}
          </fieldset>
          {who === 'student' && (
            <fieldset className="mt-5">
              <legend className="font-semibold">Sign in as</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {db.students.filter((s) => DEMO_STUDENT_IDS.includes(s.id)).map((s) => (
                  <label key={s.id} className={cn(row(studentId === s.id), 'px-3 py-2')}>
                    <input type="radio" name="student" className="sr-only" checked={studentId === s.id} onChange={() => setStudentId(s.id)} />
                    <Person name={s.name} photo={s.photo} detail={positionsOf(s.id, db).map((p) => p.name).join(', ') || 'No position'} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Button size="lg" className="mt-6 w-full" onClick={enter}>Enter portal<ArrowRight /></Button>
        </div>
        <footer>
          <PartnerLogos />
          <p className="text-muted-foreground mt-4 text-xs">Student branch prototype with sample data. This is not an official IEEE product.</p>
        </footer>
      </main>
    </div>
  )
}
