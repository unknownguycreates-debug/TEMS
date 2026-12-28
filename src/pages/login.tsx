import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SignInLayout } from '@/components/layout/sign-in-layout'
import { Button } from '@/components/ui/button'
import { DEMO_STUDENT_ID } from '@/data/seed'
import { BACKEND } from '@/lib/api'
import { FACULTY_LABEL, STUDENT_LABEL } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { PasswordLogin } from '@/pages/login-form'
import { signIn } from '@/store/store'
import type { Stakeholder } from '@/types'

const STAKEHOLDERS: { id: Stakeholder; title: string; detail: string }[] = [
  { id: 'faculty', title: FACULTY_LABEL, detail: 'Oversee the branch, approve activities and verify records.' },
  { id: 'student', title: STUDENT_LABEL, detail: 'Your profile, activities, achievements and reminders.' },
]

function DemoLogin() {
  const navigate = useNavigate()
  const [who, setWho] = useState<Stakeholder>('faculty')
  const enter = () => {
    signIn({ stakeholder: who, studentId: who === 'student' ? DEMO_STUDENT_ID : '' })
    navigate('/dashboard')
  }
  const row = (active: boolean) => cn('has-focus-visible:ring-ring flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 transition-colors has-focus-visible:ring-2', active ? 'border-primary bg-secondary' : 'bg-card hover:bg-muted')

  return (
    <SignInLayout title="Sign in to the demo" text="Choose who you are. No password is needed for this prototype.">
      <fieldset className="mt-6 grid gap-2">
        <legend className="sr-only">Stakeholder</legend>
        {STAKEHOLDERS.map((s) => (
          <label key={s.id} className={row(who === s.id)}>
            <input type="radio" name="stakeholder" className="accent-primary size-4 outline-none" checked={who === s.id} onChange={() => setWho(s.id)} />
            <span><span className="block font-semibold">{s.title}</span><span className="text-muted-foreground block text-[13px]">{s.detail}</span></span>
          </label>
        ))}
      </fieldset>
      <Button size="lg" className="mt-6 w-full" onClick={enter}>Enter portal<ArrowRight /></Button>
    </SignInLayout>
  )
}

export default BACKEND ? PasswordLogin : DemoLogin
