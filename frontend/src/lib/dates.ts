import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { useSyncExternalStore } from 'react'

export const toISO = (d: Date) => format(d, 'yyyy-MM-dd')
export const today = () => toISO(new Date())
export const fromToday = (days: number) => toISO(addDays(new Date(), days))
export const fmtDate = (iso?: string) => (iso ? format(parseISO(iso), 'd MMM yyyy') : 'Not set')
export const fmtShort = (iso?: string) => (iso ? format(parseISO(iso), 'd MMM') : 'Not set')
export const fmtTime = (hhmm: string) => {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export const daysUntil = (iso: string) => differenceInCalendarDays(parseISO(iso), new Date())
export const isUpcoming = (iso: string) => daysUntil(iso) >= 0

export function relativeDay(iso: string) {
  const n = daysUntil(iso)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return n > 0 ? `In ${n} days` : `${-n} days ago`
}

/** Academic years run July to June. Returns the starting calendar year. */
export const academicYearOf = (iso: string) => {
  const d = parseISO(iso)
  return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1
}
export const ayLabel = (start: number) => `${start}-${String((start + 1) % 100).padStart(2, '0')}`
export const ayMonths = (start: number) => Array.from({ length: 12 }, (_, i) => new Date(start, 6 + i, 1))
export const currentAY = () => academicYearOf(today())

const AY_KEY = 'sb-portal-ay'
const listeners = new Set<() => void>()
let selectedAY = Number(localStorage.getItem(AY_KEY)) || currentAY()

export const setAcademicYear = (start: number) => {
  selectedAY = start
  localStorage.setItem(AY_KEY, String(start))
  listeners.forEach((l) => l())
}

/** The academic year picked in the top bar, plus a date filter for it. */
export function useAcademicYear() {
  const ay = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => selectedAY,
  )
  return { ay, label: ayLabel(ay), inYear: (iso: string) => !!iso && academicYearOf(iso) === ay }
}
