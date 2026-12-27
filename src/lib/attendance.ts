import { store } from '@/store/store'
import type { Activity } from '@/types'

// Letters and digits that look alike, such as O and 0, are left out because students may type the code.
const SYMBOLS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => SYMBOLS[n % SYMBOLS.length]).join('')

/** The address inside the QR code. */
export const checkInLink = (code: string) => `${location.origin}/attendance/${code}`

/** Starts a session, or replaces the code of a running one. The earlier code stops working. */
export const startSession = (a: Activity) => store.update('activities', a.id, { attendanceCode: newCode() })

/** Ends the session. Members who did not check in are marked absent. */
export const endSession = (a: Activity) =>
  store.update('activities', a.id, (x) => ({ attendanceCode: '', participants: x.participants.map((p) => (p.attendance === 'Pending' ? { ...p, attendance: 'Absent' } : p)) }))

const clean = (text: string) => text.replace(/\s/g, '').toUpperCase()
export const findSession = (code: string, activities: Activity[]) => activities.find((a) => a.attendanceCode && a.attendanceCode === clean(code))

export type CheckIn = { ok: true; name: string; activity: string; again: boolean } | { ok: false; field: 'code' | 'collegeId'; message: string }

export function checkIn(code: string, collegeId: string): CheckIn {
  const { activities, students } = store.get()
  const a = findSession(code, activities)
  if (!a) return { ok: false, field: 'code', message: 'No open attendance session has this code. Check the code on the screen.' }
  const student = students.find((s) => clean(s.enrollment) === clean(collegeId))
  if (!student) return { ok: false, field: 'collegeId', message: 'No member has this college ID. You can find yours on your profile.' }
  const entry = a.participants.find((p) => p.studentId === student.id)
  if (!entry) return { ok: false, field: 'collegeId', message: `This college ID is not registered for ${a.title}. Ask the Faculty Advisor to register you.` }
  const again = entry.attendance === 'Present'
  if (!again) store.update('activities', a.id, (x) => ({ participants: x.participants.map((p) => (p.studentId === student.id ? { ...p, attendance: 'Present' } : p)) }))
  return { ok: true, name: student.name, activity: a.title, again }
}
