import { ArrowRight } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { SignInLayout } from '@/components/layout/sign-in-layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { emailOfLink, forgotPassword, login, setPassword } from '@/lib/account'
import { messageOf } from '@/lib/api'
import { useSession } from '@/store/store'

/** The logins the backend makes on your own computer (see backend/README.md). Left out of the built website. */
const SAMPLE_LOGINS = import.meta.env.DEV
  ? [
      { who: 'Faculty Advisor', login: 'advisor@tems.local' },
      { who: 'Head of Department', login: 'hod@tems.local' },
      { who: 'Ishita (student)', login: 'ishita@tems.local' },
      { who: 'Aarav (student)', login: 'aarav@tems.local' },
    ]
  : []

/** A small form that waits for the backend, and shows a refusal above its button. */
function BackendForm({ submitLabel, onSubmit, children }: { submitLabel: string; onSubmit: () => Promise<unknown>; children: ReactNode }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    await onSubmit().catch((x) => setError(messageOf(x)))
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      {children}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{submitLabel}<ArrowRight /></Button>
    </form>
  )
}

function TextField({ id, label, hint, ...input }: { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} required aria-describedby={hint && `${id}-hint`} {...input} />
      {hint && <p id={`${id}-hint`} className="text-muted-foreground text-[13px]">{hint}</p>}
    </div>
  )
}

/** Sign-in with a password, used when the backend is on. */
export function PasswordLogin() {
  const session = useSession()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [password, setPass] = useState('')
  const [forgot, setForgot] = useState<'no' | 'asking' | 'sent'>('no')
  if (session) return <Navigate to="/dashboard" replace />
  const nameField = <TextField id="login" label="Email or college ID" autoComplete="username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} />

  if (forgot !== 'no')
    return (
      <SignInLayout title="Forgot your password?" text={forgot === 'sent' ? 'If this login exists, an email with a link is on its way. The link works for 30 minutes.' : 'We send a link to your email, where you can set a new one.'}>
        {forgot === 'asking' && <BackendForm submitLabel="Send link" onSubmit={() => forgotPassword(name).then(() => setForgot('sent'))}>{nameField}</BackendForm>}
        <Button variant="link" className="mt-3 px-0" onClick={() => setForgot('no')}>Back to sign in</Button>
      </SignInLayout>
    )
  return (
    <SignInLayout title="Sign in" text="New members get an email with a link to set their password.">
      <BackendForm submitLabel="Sign in" onSubmit={() => login(name, password).then(() => navigate('/dashboard'))}>
        {nameField}
        <TextField id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPass(e.target.value)} />
      </BackendForm>
      <Button variant="link" className="mt-3 px-0" onClick={() => setForgot('asking')}>Forgot password?</Button>
      {SAMPLE_LOGINS.length > 0 && (
        <div className="mt-6 grid gap-2">
          <p className="text-muted-foreground text-[13px]">Sample logins, for testing</p>
          <div className="grid grid-cols-2 gap-2">
            {SAMPLE_LOGINS.map((s) => (
              <Button key={s.login} type="button" variant="outline" onClick={() => { setName(s.login); setPass('tems-local-123') }}>{s.who}</Button>
            ))}
          </div>
        </div>
      )}
    </SignInLayout>
  )
}

/** Opened from the link in an invite or password email. */
export default function SetPassword() {
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [problem, setProblem] = useState('')
  const [password, setPass] = useState('')
  const [again, setAgain] = useState('')
  useEffect(() => {
    emailOfLink(token || '-').then(setEmail, (e) => setProblem(messageOf(e)))
  }, [token])
  const save = async () => {
    if (password !== again) throw new Error('The two passwords are not the same.')
    await setPassword(token, password)
    toast.success('Password saved. Sign in with it.')
    navigate('/login', { replace: true })
  }

  if (problem) return <SignInLayout title="This link does not work" text={problem}><Button variant="outline" className="mt-6" onClick={() => navigate('/login')}>Go to sign in</Button></SignInLayout>
  return (
    <SignInLayout title="Set your password" text={email && `For ${email}`}>
      <BackendForm submitLabel="Save password" onSubmit={save}>
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <TextField id="new-password" label="New password" hint="At least 10 characters" type="password" autoComplete="new-password" minLength={10} value={password} onChange={(e) => setPass(e.target.value)} />
        <TextField id="again" label="New password again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      </BackendForm>
    </SignInLayout>
  )
}
