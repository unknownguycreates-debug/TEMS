import { useEffect } from 'react'
import { toast } from 'sonner'
import { api, ApiError, BACKEND, messageOf } from '@/lib/api'
import { isServerFile, readFile } from '@/lib/files'
import { setRecords, signOut } from '@/store/store'
import type { AcademicDate, Achievement, Activity, EventDashboard, EventReport, FileRef, Funding } from '@/types'

/** Achievements, activities, the calendar, funding and event dashboards that live in the backend. */

export async function loadRecords() {
  const [achievements, activities, academic, funding, events, eventReports] = await Promise.all([
    api<Achievement[]>('GET', '/achievements'), api<Activity[]>('GET', '/activities'), api<AcademicDate[]>('GET', '/academic'), api<Funding[]>('GET', '/funding'),
    api<EventDashboard[]>('GET', '/events'), api<EventReport[]>('GET', '/event-reports'),
  ])
  setRecords({ achievements, activities, academic, funding, events, eventReports })
}

/** For pages people work on together: what the others change shows up without a refresh. */
export const useLiveRecords = () =>
  useEffect(() => {
    if (!BACKEND) return
    const timer = setInterval(() => document.hidden || loadRecords().catch(() => undefined), 15_000)
    return () => clearInterval(timer)
  }, [])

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
