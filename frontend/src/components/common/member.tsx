import type { ReactNode } from 'react'
import { Person } from '@/components/common/blocks'
import { useStudentLookup } from '@/store/store'

/** A student shown by id, with their photo. */
export function Member({ id, detail }: { id: string; detail?: ReactNode }) {
  const s = useStudentLookup().get(id)
  return <Person name={s?.name ?? 'Unassigned'} photo={s?.photo} detail={detail ?? (s && `${s.department}, year ${s.year}`)} />
}
