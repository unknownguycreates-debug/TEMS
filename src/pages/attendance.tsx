import { CircleCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Logo } from '@/components/layout/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { checkIn, findSession, type CheckIn } from '@/lib/attendance'
import { fmtDate } from '@/lib/dates'
import { useDB, useSession } from '@/store/store'

/** Opened by the QR code. It works without signing in, so members can use it at the door. */
export default function Attendance() {
  const { code: scanned = '' } = useParams()
  const { activities, students } = useDB()
  const session = useSession()
  const [code, setCode] = useState(scanned)
  const [collegeId, setCollegeId] = useState(() => students.find((s) => s.id === session?.studentId)?.enrollment ?? '')
  const [result, setResult] = useState<CheckIn | null>(null)
  const activity = findSession(code, activities)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setResult(checkIn(code, collegeId))
  }
  const next = () => {
    setResult(null)
    setCollegeId('')
  }
  const field = (name: 'code' | 'collegeId', label: string, value: string, change: (v: string) => void) => {
    const error = result?.ok === false && result.field === name ? result.message : ''
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={name}>{label}</Label>
        <Input id={name} required autoComplete="off" autoCapitalize="characters" spellCheck={false} className="h-11 uppercase" value={value} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} onChange={(e) => (change(e.target.value), setResult(null))} />
        {error && <p id={`${name}-error`} role="alert" className="text-destructive text-[13px]">{error}</p>}
      </div>
    )
  }
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-14">
      <section className="bg-card w-full max-w-md rounded-lg border p-6">
        <Logo name="tems" className="mb-6 h-20" />
        {result?.ok ? (
          <div role="status">
            <CircleCheck className="text-success size-10" aria-hidden />
            <h1 className="mt-3 text-xl font-semibold">{result.again ? 'You were already marked present' : 'You are marked present'}</h1>
            <p className="mt-1 text-base">{result.name}, {result.activity}</p>
            <div className="mt-6 flex flex-wrap gap-2"><Button onClick={next}>Mark another member</Button><Button variant="outline" asChild><Link to="/">Open the portal</Link></Button></div>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-5">
            <div>
              <h1 className="text-xl font-semibold">Mark your attendance</h1>
              <p className="text-muted-foreground mt-1">{activity ? `${activity.title}, ${fmtDate(activity.date)}` : 'Enter the code shown at the activity.'}</p>
            </div>
            {field('code', 'Session code', code, setCode)}
            {field('collegeId', 'College ID', collegeId, setCollegeId)}
            <Button type="submit" size="lg">Mark me present</Button>
            {scanned && !activity && <p className="text-muted-foreground text-[13px]">In this demo, a session works only in the browser where the Faculty Advisor started it, so a scan from a phone cannot find it yet.</p>}
          </form>
        )}
      </section>
    </main>
  )
}
