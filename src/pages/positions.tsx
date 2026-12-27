import { Link, Navigate } from 'react-router-dom'
import { PageHeader, Portrait } from '@/components/common/blocks'
import { fmtDate } from '@/lib/dates'
import { useCurrentUser, useDB, useStudentLookup } from '@/store/store'

/** For member students. The Faculty Advisor sets positions on member profiles. */
export default function Positions() {
  const { positions } = useDB()
  const { get, name } = useStudentLookup()
  if (useCurrentUser().manages) return <Navigate to="/dashboard" replace />
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Positions and responsibilities" description="Who holds each position in the student branch, and what they are responsible for." />
      <ul className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {positions.map((p) => {
          const s = get(p.holderId)
          return (
            <li key={p.id} className="bg-card flex flex-col gap-5 rounded-lg border p-5 sm:flex-row">
              <div className="w-28 shrink-0">
                {s ? <Link to={`/members/${s.id}`} className="focus-visible:ring-ring block rounded-md outline-none focus-visible:ring-2"><Portrait name={s.name} photo={s.photo} className="rounded-md" /></Link> : <div className="text-muted-foreground flex aspect-[4/5] items-center justify-center rounded-md border border-dashed">Vacant</div>}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="text-lg font-semibold">{p.name}</h2>
                {s && <p><Link to={`/members/${s.id}`} className="text-primary font-medium hover:underline">{s.name}</Link><span className="text-muted-foreground">, since {fmtDate(p.since)}</span></p>}
                <p className="text-muted-foreground mt-1">{p.summary}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5">{p.duties.map((d) => <li key={d}>{d}</li>)}</ul>
                {p.history.length > 0 && (
                  <div className="mt-4 border-t pt-3">
                    <h3 className="text-muted-foreground text-[13px]">Held before by</h3>
                    <ul className="mt-1 space-y-1">{p.history.map((h) => <li key={h.studentId + h.since}><Link to={`/members/${h.studentId}`} className="font-medium hover:underline">{name(h.studentId)}</Link><span className="text-muted-foreground">, {fmtDate(h.since)} to {fmtDate(h.until)}</span></li>)}</ul>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
