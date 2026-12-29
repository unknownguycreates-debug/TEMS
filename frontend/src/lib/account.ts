import { toast } from 'sonner'
import { openForm } from '@/components/common/dialogs'
import { api, ApiError } from '@/lib/api'
import { loadRecords } from '@/lib/records'
import { setPeople, signIn, signOut, store } from '@/store/store'
import type { Position, Staff, Student } from '@/types'

/** Logins and member profiles that live in the backend. */

interface Me {
  id: string
  role: 'FACULTY' | 'HOD' | 'STUDENT'
  name: string
}
interface People {
  staff: (Staff & { role: Me['role'] })[]
  students: Student[]
}

/** Runs a request for a signed-in person. When the login has ended, the sign-in page opens. */
async function signedIn<T>(request: Promise<T>) {
  try {
    return await request
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) signOut()
    throw e
  }
}

export async function loadPeople() {
  const [{ staff, students }, positions] = await signedIn(Promise.all([api<People>('GET', '/people'), api<Position[]>('GET', '/positions')]))
  // The Faculty Advisor comes first, because students write to the first one.
  const ordered = [...staff].sort((a, b) => Number(b.role === 'FACULTY') - Number(a.role === 'FACULTY'))
  setPeople(ordered, students.map((s) => ({ ...s, account: s.account ?? undefined })), positions)
  await signedIn(loadRecords())
}

async function enter(me: Me) {
  await loadPeople()
  signIn(me.role === 'STUDENT' ? { stakeholder: 'student', studentId: me.id } : { stakeholder: 'faculty', studentId: '', staffId: me.id })
}

/** Picks up the login this device already has. */
export async function resume() {
  const { user } = await api<{ user: Me | null }>('GET', '/auth/me')
  if (user) await enter(user)
}

// People can change in another login, so the list is fetched again when someone returns to the window.
export const refreshOnReturn = () =>
  window.addEventListener('focus', () => {
    if (store.get().staff.length) loadPeople().catch(() => undefined) // The next click shows the problem, if it lasts.
  })

export const login = async (name: string, password: string) => {
  const { user } = await api<{ user: Me }>('POST', '/auth/login', { login: name, password })
  await enter(user)
}

export async function logout() {
  await api('POST', '/auth/logout').catch((e) => {
    if (!(e instanceof ApiError) || e.status !== 401) throw e
  })
  signOut()
}

export const forgotPassword = (name: string) => api('POST', '/auth/forgot', { login: name })
export const emailOfLink = (token: string) => api<{ email: string }>('POST', '/auth/link', { token }).then((r) => r.email)
export const setPassword = (token: string, password: string) => api('POST', '/auth/password', { token, password })

export const openPasswordForm = () =>
  openForm({
    title: 'Change password', description: 'You are then signed out on every device, and sign in again with the new password.', submitLabel: 'Change password',
    fields: [
      { name: 'current', label: 'Current password', type: 'password' },
      { name: 'password', label: 'New password', type: 'password', hint: 'At least 10 characters' },
      { name: 'again', label: 'New password again', type: 'password' },
    ],
    send: ({ current, password, again }) => {
      if (password !== again) throw new Error('The two new passwords are not the same.')
      return signedIn(api('POST', '/auth/change-password', { current, password }))
    },
    onSubmit: () => (signOut(), toast.success('Password changed. Sign in with the new one.')),
  })

type MemberForm = Omit<Student, 'id' | 'photo' | 'account'>
export async function saveMember(v: MemberForm, id?: string) {
  await signedIn(id ? api('PUT', `/students/${id}`, v) : api('POST', '/students', v))
  await loadPeople()
}
export async function saveOwnDetails(v: Pick<Student, 'email' | 'phone' | 'about' | 'github' | 'linkedin'>) {
  await signedIn(api('PUT', '/me', v))
  await loadPeople()
}
export const inviteAgain = (id: string) => signedIn(api('POST', `/students/${id}/invite`))
export async function setLoginActive(id: string, active: boolean) {
  await signedIn(api('PUT', `/students/${id}/active`, { active }))
  await loadPeople()
}

/** Sets a photo from the data URL the upload button makes, or removes it when empty. Without a student id it is one's own. */
export async function savePhoto(photo: string, studentId?: string) {
  const path = studentId ? `/students/${studentId}/photo` : '/me/photo'
  if (photo) {
    const form = new FormData()
    form.append('photo', await (await fetch(photo)).blob(), 'photo.jpg')
    await signedIn(api('PUT', path, form))
  } else await signedIn(api('DELETE', path))
  await loadPeople()
}
export async function savePosition(studentId: string, positionId: string | null, since: string) {
  await signedIn(api('PUT', `/students/${studentId}/position`, { positionId, since }))
  await loadPeople()
}
