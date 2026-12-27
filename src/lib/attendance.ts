import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { store } from '@/store/store'
import type { Activity, Student } from '@/types'

// Letters and digits that look or sound alike, such as O and 0, are left out because the code is read aloud and typed.
const SYMBOLS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => SYMBOLS[n % SYMBOLS.length]).join('')

/** Starts a session, or replaces the code of a running one. The earlier code stops working. */
export const startSession = (a: Activity) => store.update('activities', a.id, { attendanceCode: newCode() })

/** Ends the session. Members who did not mark their attendance are marked absent. */
export const endSession = (a: Activity) =>
  store.update('activities', a.id, (x) => ({ attendanceCode: '', participants: x.participants.map((p) => (p.attendance === 'Pending' ? { ...p, attendance: 'Absent' } : p)) }))

const clean = (text: string) => text.replace(/\s/g, '').toUpperCase()

/** Marks the student present and returns the activity, or says what is wrong. */
function markPresent(student: Student, code: string, collegeId: string): { activity: Activity } | { error: string } {
  const activity = store.get().activities.find((a) => a.attendanceCode && a.attendanceCode === clean(code))
  if (!activity) return { error: 'No open attendance session has this code. Check it with the Faculty Advisor.' }
  if (clean(collegeId) !== clean(student.enrollment)) return { error: 'This is not your college ID. You can only mark your own attendance.' }
  if (!activity.participants.some((p) => p.studentId === student.id)) return { error: `You are not registered for ${activity.title}. Ask the Faculty Advisor to register you.` }
  store.update('activities', activity.id, (a) => ({ participants: a.participants.map((p) => (p.studentId === student.id ? { ...p, attendance: 'Present' } : p)) }))
  return { activity }
}

export function openAttendanceForm(student: Student, values: { code: string; collegeId: string } = { code: '', collegeId: student.enrollment }) {
  openForm({
    title: 'Mark my attendance', description: 'The Faculty Advisor gives you the session code at the activity.', submitLabel: 'Mark me present', values,
    fields: [
      { name: 'code', label: 'Session code', half: true },
      { name: 'collegeId', label: 'College ID', half: true },
    ],
    onSubmit: ({ code, collegeId }) => {
      const result = markPresent(student, code, collegeId)
      if ('activity' in result) return toast.success(`You are marked present for ${result.activity.title}`)
      toast.error(result.error)
      openAttendanceForm(student, { code, collegeId })
    },
  })
}
