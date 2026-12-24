import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, PageHeader, Portrait } from '@/components/common/blocks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEPARTMENTS } from '@/lib/constants'
import { plural } from '@/lib/format'
import { positionsOf } from '@/lib/metrics'
import { openStudentForm } from '@/lib/record-forms'
import { useCurrentUser, useDB } from '@/store/store'

const PAGE = 12

export default function Members() {
  const db = useDB()
  const user = useCurrentUser()
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('all')
  const [limit, setLimit] = useState(PAGE)
  const found = db.students.filter(
    (s) => (department === 'all' || s.department === department) && `${s.name} ${s.enrollment} ${positionsOf(s.id, db).map((p) => p.name).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Member profiles" description={`${plural(db.students.length, 'member student')} of the IEEE student branch.`} actions={user.can('approve') && <Button onClick={() => openStudentForm()}><Plus />Add member</Button>} />
      <div className="flex flex-wrap gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" aria-hidden />
          <Input aria-label="Search members" placeholder="Search name, position or ID" className="bg-card pl-8.5" value={query} onChange={(e) => (setQuery(e.target.value), setLimit(PAGE))} />
        </div>
        <Select value={department} onValueChange={(v) => (setDepartment(v), setLimit(PAGE))}>
          <SelectTrigger aria-label="Department" className="bg-card"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All departments</SelectItem>{DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {found.length ? (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-6">
          {found.slice(0, limit).map((s) => (
            <li key={s.id}>
              <Link to={`/members/${s.id}`} className="bg-card hover:border-primary focus-visible:ring-ring block h-full overflow-hidden rounded-lg border outline-none transition-colors focus-visible:ring-2">
                <Portrait name={s.name} photo={s.photo} />
                <span className="block px-3.5 py-3">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="text-primary block text-[13px] font-medium">{positionsOf(s.id, db).map((p) => p.name).join(', ') || 'Member'}</span>
                  <span className="text-muted-foreground mt-0.5 block text-[13px]">{s.department}, year {s.year}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <div className="bg-card rounded-lg border"><EmptyState title="No members match" body="Try a shorter name or another department." /></div>}
      {found.length > limit && <Button variant="outline" className="justify-self-center" onClick={() => setLimit(limit + PAGE)}>Show more members</Button>}
    </div>
  )
}
