import { useEffect } from 'react'
import { toast } from 'sonner'
import { api, ApiError, BACKEND, messageOf } from '@/lib/api'
import { isServerFile, readFile } from '@/lib/files'
import { setRecords, signOut, store } from '@/store/store'
import type { AcademicDate, Achievement, Activity, Answer, AttendanceSession, EventDashboard, EventReport, FileRef, Funding, Message, Notification, Opportunity, Reminder, Resource, Sprint, Task } from '@/types'

/** Achievements, activities, the calendar, funding, event dashboards, attendance, sprints, tasks, the digital locker, chats and reminders that live in the backend. */

export async function loadRecords() {
  const [achievements, activities, academic, funding, events, eventReports, sessions, sprints, tasks, opportunities, resources, notifications, messages, reminders, readMarks] = await Promise.all([
    api<Achievement[]>('GET', '/achievements'), api<Activity[]>('GET', '/activities'), api<AcademicDate[]>('GET', '/academic'), api<Funding[]>('GET', '/funding'),
    api<EventDashboard[]>('GET', '/events'), api<EventReport[]>('GET', '/event-reports'), api<AttendanceSession[]>('GET', '/sessions'), api<Sprint[]>('GET', '/sprints'), api<Task[]>('GET', '/tasks'), api<Opportunity[]>('GET', '/opportunities'), api<Resource[]>('GET', '/resources'), api<Notification[]>('GET', '/notifications'),
    api<Message[]>('GET', '/messages'), api<Reminder[]>('GET', '/reminders'), api<string[]>('GET', '/read-marks'),
  ])
  setRecords({ achievements, activities, academic, funding, events, eventReports, sessions, sprints, tasks, opportunities, resources, notifications, messages, reminders }, readMarks)
}

/** For pages people work on together: what the others change shows up without a refresh. */
export const useLiveRecords = () =>
  useEffect(() => {
    if (!BACKEND) return
    const timer = setInterval(() => document.hidden || loadRecords().catch(() => undefined), 15_000)
    return () => clearInterval(timer)
  }, [])

/** Keeps the bell and the chats up to date. When something new has arrived, the records it points to are fetched too. */
export const useLiveNotifications = (every = 15_000) =>
  useEffect(() => {
    if (!BACKEND) return
    const check = async () => {
      const [notifications, messages] = await Promise.all([api<Notification[]>('GET', '/notifications'), api<Message[]>('GET', '/messages')])
      const { notifications: shown, messages: known } = store.get()
      const seen = new Set(shown.map((n) => n.id))
      const read = new Map(known.map((m) => [m.id, m.read]))
      if (notifications.some((n) => !seen.has(n.id)) || messages.some((m) => read.get(m.id) !== m.read)) await loadRecords()
    }
    const timer = setInterval(() => document.hidden || check().catch(() => undefined), every)
    return () => clearInterval(timer)
  }, [every])

/** Sends a change, then fetches the records again. When the login has ended, the sign-in page opens. */
export async function change<T = void>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) {
  try {
    const result = await api<T>(method, path, body)
    await loadRecords()
    return result
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) signOut()
    throw e
  }
}

/** A change made by a button: says what happened, or why it was refused. Resolves to false when it was refused. */
export const act = (method: 'POST' | 'PUT' | 'DELETE', path: string, done?: string, body?: unknown) =>
  change(method, path, body).then(() => (done && toast.success(done), true), (e) => (toast.error(messageOf(e)), false))

/** Sends the files that are still only in this browser, and returns the ids of all of them. */
async function upload(files: FileRef[]) {
  const ids: string[] = []
  for (const f of files) {
    if (isServerFile(f.id)) ids.push(f.id!)
    else {
      const content = await readFile(f)
      if (!content) throw new Error(`Attach ${f.name} again.`)
      const form = new FormData()
      form.append('file', content, f.name)
      ids.push((await api<{ id: string }>('POST', '/files', form)).id)
    }
  }
  return ids
}

export async function saveAchievement(v: Record<string, unknown>, id?: string) {
  await change(id ? 'PUT' : 'POST', id ? `/achievements/${id}` : '/achievements', { ...v, evidence: await upload(v.evidence as FileRef[]) })
}

/** Money in or out, a receipt or a budget line: the form with its files uploaded. */
export async function saveWithFiles(method: 'POST' | 'PUT', path: string, v: Record<string, unknown>) {
  await change(method, path, { ...v, files: await upload((v.files as FileRef[]) ?? []) })
}

export async function saveProof(id: string, files: FileRef[], link: string, note: string) {
  await change('PUT', `/tasks/${id}/proof`, { files: await upload(files), link, note })
}

export async function saveApplication(opportunityId: string, answers: Answer[], files: FileRef[]) {
  await change('POST', `/opportunities/${opportunityId}/applications`, { answers, files: await upload(files) })
}

export async function saveResource(v: Record<string, unknown>, id?: string) {
  await change(id ? 'PUT' : 'POST', id ? `/resources/${id}` : '/resources', { ...v, files: await upload(v.files as FileRef[]) })
}

export async function sendMessage(studentId: string, body: string, files: FileRef[], link: Message['link']) {
  await change('POST', `/messages/${studentId}`, { body, files: await upload(files), link })
}

/** Returns the id of the activity. */
export async function saveActivity(v: Record<string, unknown>, id?: string) {
  if (id) return change('PUT', `/activities/${id}`, v).then(() => id)
  return (await change<{ id: string }>('POST', '/activities', v)).id
}

export async function saveReport(id: string, report: string, files: FileRef[]) {
  await change('PUT', `/activities/${id}/report`, { report, files: await upload(files) })
}

/** Sends only what was added or removed, so two people can change the files of an event at the same time. */
export async function saveEventFiles(id: string, before: FileRef[], files: FileRef[]) {
  const added = await upload(files.filter((f) => !before.some((b) => b.id === f.id)))
  if (added.length) await change('POST', `/events/${id}/files`, { files: added })
  for (const f of before.filter((b) => !files.some((x) => x.id === b.id))) await change('DELETE', `/events/${id}/files/${f.id}`)
}

export async function saveDate(v: Record<string, unknown>, id?: string) {
  if (id) return change('PUT', `/academic/${id}`, v).then(() => id)
  return (await change<{ id: string }>('POST', '/academic', v)).id
}
