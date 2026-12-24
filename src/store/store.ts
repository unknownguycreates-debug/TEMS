import { addDays, parseISO } from 'date-fns'
import { useMemo, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { createSeed } from '@/data/seed'
import { FACULTY_LABEL, STUDENT_LABEL } from '@/lib/constants'
import { fmtDate, fmtTime, isUpcoming, today, toISO } from '@/lib/dates'
import { uid } from '@/lib/format'
import type { Collection, Database, Notification, Reminder, Session, Student } from '@/types'

const DB_KEY = 'sb-portal-db-v2'
const SESSION_KEY = 'sb-portal-session-v2'

const read = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** Returns false when the browser refuses, for example when storage is full. The app still works for this visit. */
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Fills in fields added since this browser last saved its data. */
const upgrade = (saved: Database): Database => ({
  ...saved,
  positions: saved.positions.map((p) => ({ ...p, history: p.history ?? [] })),
  activities: saved.activities.map((a) => ({
    ...a,
    proposedBy: a.proposedBy ?? (a.status === 'Proposed' ? (a.conductedBy[0] ?? '') : ''),
    remark: a.remark ?? '',
    feedback: a.feedback ?? [],
    reminderReadBy: a.reminderReadBy ?? [],
  })),
})

const saved = read<Database>(DB_KEY)
let db: Database = saved ? upgrade(saved) : createSeed()
let session: Session | null = read<Session>(SESSION_KEY)
const listeners = new Set<() => void>()

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))
const emit = () => listeners.forEach((l) => l())

const commit = (next: Database) => {
  db = next
  if (!write(DB_KEY, db)) toast.error('This browser is out of space, so the last change will not survive a refresh.', { id: 'storage' })
  emit()
}

type Item<C extends Collection> = Database[C][number]

/** Create, update and delete for every mock collection. */
export const store = {
  get: () => db,
  add<C extends Collection>(collection: C, item: Omit<Item<C>, 'id'>): Item<C> {
    const created = { ...item, id: uid(collection.slice(0, 3)) } as Item<C>
    commit({ ...db, [collection]: [created, ...db[collection]] })
    return created
  },
  update<C extends Collection>(collection: C, id: string, change: Partial<Item<C>> | ((item: Item<C>) => Partial<Item<C>>)) {
    const rows = db[collection] as Item<C>[]
    commit({
      ...db,
      [collection]: rows.map((r) => (r.id === id ? { ...r, ...(typeof change === 'function' ? change(r) : change) } : r)),
    })
  },
  remove(collection: Collection, id: string) {
    const rows = db[collection] as { id: string }[]
    commit({ ...db, [collection]: rows.filter((r) => r.id !== id) })
  },
  notify(n: Pick<Notification, 'title' | 'body' | 'link' | 'audience'>) {
    store.add('notifications', { ...n, date: new Date().toISOString(), readBy: [] })
  },
  reset() {
    commit(createSeed())
  },
}

export const signIn = (next: Session) => {
  session = next
  write(SESSION_KEY, session)
  emit()
}
export const signOut = () => {
  session = null
  write(SESSION_KEY, null)
  emit()
}

export const useDB = () => useSyncExternalStore(subscribe, () => db)
export const useSession = () => useSyncExternalStore(subscribe, () => session)

export interface CurrentUser {
  stakeholder: Session['stakeholder']
  /** Student id, or "faculty" for the Faculty Advisor login. */
  id: string
  name: string
  photo: string
  subtitle: string
  student: Student | undefined
  /** Only the Faculty Advisor manages records. Every member student has the same access, whatever position they hold. */
  manages: boolean
}

/** The signed-in demo user. */
export function useCurrentUser(): CurrentUser {
  const { students, staff, positions } = useDB()
  const current = useSession()
  return useMemo(() => {
    const stakeholder = current?.stakeholder ?? 'student'
    const student = stakeholder === 'student' ? students.find((s) => s.id === current?.studentId) : undefined
    const person = student ?? staff[0]
    const held = positions.filter((p) => p.holderId === student?.id).map((p) => p.name)
    return {
      stakeholder,
      id: student?.id ?? stakeholder,
      name: person.name,
      photo: person.photo,
      subtitle: stakeholder === 'faculty' ? FACULTY_LABEL : held.join(', ') || STUDENT_LABEL,
      student,
      manages: stakeholder === 'faculty',
    }
  }, [current, students, staff, positions])
}

const isFor = (audience: string, user: CurrentUser, { activities }: Database) =>
  audience === 'all' || audience === user.stakeholder || audience === user.id ||
  (audience.startsWith('activity:') && !!activities.find((a) => a.id === audience.slice(9))?.participants.some((p) => p.studentId === user.id))

/** Members registered for an approved activity are reminded the day before. Nobody has to set this up. */
const automaticReminders = ({ activities }: Database) =>
  activities
    .filter((a) => a.status === 'Approved' && isUpcoming(a.date))
    .map((a) => ({
      id: a.id,
      title: a.title,
      body: `${fmtDate(a.date)}, ${fmtTime(a.time)}. ${a.venue || 'Venue to be announced'}.`,
      date: toISO(addDays(parseISO(a.date), -1)),
      audience: `activity:${a.id}`,
      by: 'the portal',
      readBy: a.reminderReadBy,
    }))

/** Notifications for this user. A reminder joins the list on its date. */
export function useNotifications() {
  const db = useDB()
  const user = useCurrentUser()
  const due = <T extends Reminder>(r: T) => ({ ...r, title: `Reminder: ${r.title}`, date: new Date(`${r.date}T00:00`).toISOString() })
  const mine = [
    ...db.notifications.map((n) => ({ ...n, source: 'notifications' as const })),
    ...db.reminders.filter((r) => r.date <= today()).map((r) => ({ ...due(r), link: '/reminders', source: 'reminders' as const })),
    ...automaticReminders(db).filter((r) => r.date <= today()).map((r) => ({ ...due(r), link: `/activities/${r.id}`, source: 'activities' as const })),
  ]
    .filter((n) => isFor(n.audience, user, db))
    .sort((a, b) => b.date.localeCompare(a.date))
  type Item = (typeof mine)[number]
  const isRead = (n: Item) => n.readBy.includes(user.id)
  const markRead = (n: Item) => {
    if (isRead(n)) return
    if (n.source === 'activities') store.update('activities', n.id, (a) => ({ reminderReadBy: [...a.reminderReadBy, user.id] }))
    else store.update(n.source, n.id, (row) => ({ readBy: [...row.readBy, user.id] }))
  }
  return { items: mine, unread: mine.filter((n) => !isRead(n)).length, isRead, markRead, markAll: () => mine.forEach(markRead) }
}

/** Reminders still ahead: the ones sent to this user, plus every one for people who manage reminders. */
export function useUpcomingReminders() {
  const db = useDB()
  const user = useCurrentUser()
  return [...db.reminders.map((r) => ({ ...r, automatic: false })), ...automaticReminders(db).map((r) => ({ ...r, automatic: true }))]
    .filter((r) => r.date > today() && (user.manages || isFor(r.audience, user, db)))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Look up a student by id with a safe fallback name. */
export function useStudentLookup() {
  const { students } = useDB()
  return useMemo(() => {
    const byId = new Map(students.map((s) => [s.id, s]))
    return { get: (id: string) => byId.get(id), name: (id: string) => byId.get(id)?.name ?? 'Unassigned' }
  }, [students])
}
