import { addDays, parseISO } from 'date-fns'
import { useMemo, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { createEmpty, createSeed } from '@/data/seed'
import { api, BACKEND } from '@/lib/api'
import { FACULTY_LABEL, STUDENT_LABEL } from '@/lib/constants'
import { fmtDate, fmtTime, isUpcoming, today, toISO } from '@/lib/dates'
import { clearFiles } from '@/lib/files'
import { uid } from '@/lib/format'
import { isEligible } from '@/lib/eligibility'
import { latestMessages, previewOf, unreadFor } from '@/lib/messages'
import type { Collection, Database, Notification, Position, Reminder, Session, Staff, Stakeholder, Student } from '@/types'

const DB_KEY = BACKEND ? 'sb-portal-backend-v1' : 'sb-portal-db-v2'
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

/** Fills in fields added since this browser last saved its data, and drops the made-up phone numbers of older sample data so WhatsApp never opens a stranger's chat. */
const upgrade = (saved: Database): Database => {
  const fresh = createSeed()
  // The sample event dashboard needs its activity, which older saved data does not have.
  const sample = !saved.events && !saved.activities.some((a) => a.id === 'e13') ? fresh.activities.filter((a) => a.id === 'e13') : []
  return {
    ...fresh, // Whole areas added later start with their sample records.
    ...saved,
    students: saved.students.map((s) => (/^\+91 90000 1[01]\d{3}$/.test(s.phone) ? { ...s, phone: '' } : s)),
    positions: saved.positions.map((p) => ({ ...p, history: p.history ?? [] })),
    activities: [...sample, ...saved.activities].map((a) => ({
      ...a,
      proposedBy: a.proposedBy ?? (a.status === 'Proposed' ? (a.conductedBy[0] ?? '') : ''),
      remark: a.remark ?? '',
      feedback: a.feedback ?? [],
      reminderReadBy: a.reminderReadBy ?? [],
    })),
    funding: saved.funding.map((f) => ({ ...f, link: f.link ?? fresh.funding.find((x) => x.id === f.id)?.link ?? '' })),
  }
}

/** With the backend, these come from it and are not left behind in the browser. */
const ON_SERVER = ['staff', 'students', 'positions', 'achievements', 'activities', 'academic', 'funding', 'events', 'eventReports', 'sessions', 'sprints', 'tasks', 'opportunities', 'resources', 'notifications', 'messages', 'reminders'] as const
type OnServer = Pick<Database, (typeof ON_SERVER)[number]>
const serverPart = (from?: Database) => Object.fromEntries(ON_SERVER.map((k) => [k, from?.[k] ?? []])) as unknown as OnServer

const saved = read<Database>(DB_KEY)
let db: Database = BACKEND ? { ...createEmpty(), ...saved, ...serverPart() } : saved ? upgrade(saved) : createSeed()
/** Each window keeps its own login, so the two sides of a chat can be open side by side. A new window starts with the last login used. */
const ownSession = () => {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}
// With the backend, only the backend knows who is signed in.
let session: Session | null = BACKEND ? null : (ownSession() ?? read<Session>(SESSION_KEY))
const keepSession = () => {
  if (BACKEND) return
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Private windows can refuse storage. The login then lasts until a refresh.
  }
}
keepSession()

/** With the backend: the reminders this person has read. */
let readHere = new Set<string>()

const listeners = new Set<() => void>()

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))
const emit = () => listeners.forEach((l) => l())

const commit = (next: Database) => {
  db = next
  if (!write(DB_KEY, BACKEND ? { ...db, ...serverPart() } : db)) toast.error('This browser is out of space, so the last change will not survive a refresh.', { id: 'storage' })
  emit()
}

// Another window of this browser changed the data.
window.addEventListener('storage', (e) => {
  const next = e.key === DB_KEY && read<Database>(DB_KEY)
  if (!next) return
  db = BACKEND ? { ...next, ...serverPart(db) } : upgrade(next)
  emit()
})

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
  /** Marks what the other side wrote in one conversation as read. */
  readMessages(studentId: string, reader: Stakeholder) {
    // Shown at once, and saved by the backend. If it is not saved, they show as unread again.
    if (BACKEND && unreadFor(reader, db, studentId).length) api('PUT', `/messages/${studentId}/read`).catch(() => undefined)
    commit({ ...db, messages: db.messages.map((m) => (m.studentId === studentId && m.from !== reader && !m.read ? { ...m, read: true } : m)) })
  },
  reset() {
    commit(createSeed())
    clearFiles().catch(() => undefined) // The records that used them are gone, so a leftover file is harmless.
  },
}

/** Shows the people the backend sent. */
export const setPeople = (staff: Staff[], students: Student[], positions: Position[]) => {
  db = { ...db, staff, students, positions }
  emit()
}

/** Shows the records the backend sent. readMarks are the reminders this person has read, by the id of the reminder or activity. */
export const setRecords = (records: Pick<Database, 'achievements' | 'activities' | 'academic' | 'funding' | 'events' | 'eventReports' | 'sessions' | 'sprints' | 'tasks' | 'opportunities' | 'resources' | 'notifications' | 'messages' | 'reminders'>, readMarks: string[]) => {
  readHere = new Set(readMarks)
  db = { ...db, ...records, reminders: records.reminders.map((r) => ({ ...r, readBy: [] })), activities: records.activities.map((a) => ({ ...a, reminderReadBy: [] })) }
  emit()
}

export const signIn = (next: Session) => {
  session = next
  if (!BACKEND) write(SESSION_KEY, session)
  keepSession()
  emit()
}
export const signOut = () => {
  session = null
  if (!BACKEND) write(SESSION_KEY, null)
  keepSession()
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
  /** The staff member, when this is not a student. */
  staff: Staff | undefined
  /** Private chats are for students and the Faculty Advisor. The Head of Department has none. */
  chats: boolean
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
    const member = student ? undefined : (staff.find((s) => s.id === current?.staffId) ?? staff[0])
    const person = student ?? member
    const held = positions.filter((p) => p.holderId === student?.id).map((p) => p.name)
    return {
      stakeholder,
      id: student?.id ?? stakeholder,
      name: person?.name ?? '',
      photo: person?.photo ?? '',
      subtitle: stakeholder === 'faculty' ? (BACKEND && member?.title) || FACULTY_LABEL : held.join(', ') || STUDENT_LABEL,
      student,
      staff: member,
      manages: stakeholder === 'faculty',
      chats: (member as { role?: string } | undefined)?.role !== 'HOD',
    }
  }, [current, students, staff, positions])
}

const isFor = (audience: string, user: Pick<CurrentUser, 'stakeholder' | 'id' | 'student'>, { activities, opportunities }: Database) =>
  audience === 'all' || audience === user.stakeholder || audience === user.id ||
  (audience.startsWith('opportunity:') && !!user.student && opportunities.some((o) => o.id === audience.slice(12) && isEligible(o, user.student!))) ||
  (audience.startsWith('activity:') && !!activities.find((a) => a.id === audience.slice(9))?.participants.some((p) => p.studentId === user.id))

/** The member students a reminder or notification goes to. */
export const recipientsOf = (audience: string, db: Database) => db.students.filter((s) => isFor(audience, { stakeholder: 'student', id: s.id, student: s }, db))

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
    // Unread messages show once per conversation, and leave the list when the conversation is opened.
    ...latestMessages({ ...db, messages: unreadFor(user.stakeholder, db) }).map((m) => ({
      id: m.studentId, title: `Message from ${m.from === 'faculty' ? db.staff[0].name : (db.students.find((s) => s.id === m.studentId)?.name ?? 'a member')}`,
      body: previewOf(m).length > 90 ? `${previewOf(m).slice(0, 90)}...` : previewOf(m), date: m.date, link: `/messages/${m.studentId}`,
      audience: m.from === 'faculty' ? m.studentId : 'faculty', readBy: [] as string[], source: 'messages' as const,
    })),
  ]
    .filter((n) => isFor(n.audience, user, db))
    .sort((a, b) => b.date.localeCompare(a.date))
  type Item = (typeof mine)[number]
  const isRead = (n: Item) => n.readBy.includes(user.id) || ((n.source === 'reminders' || n.source === 'activities') && readHere.has(n.id))
  const markRead = (n: Item) => {
    if (isRead(n)) return
    if (n.source === 'messages') store.readMessages(n.id, user.stakeholder)
    else if (BACKEND && n.source === 'notifications') {
      store.update('notifications', n.id, { readBy: [user.id] }) // Shown at once, and saved by the backend.
      api('PUT', `/notifications/${n.id}/read`).catch(() => undefined) // If it is not saved, it shows as unread again.
    } else if (BACKEND && (n.source === 'reminders' || n.source === 'activities')) {
      readHere.add(n.id)
      commit({ ...db })
      api('PUT', `/read-marks/${n.id}`).catch(() => undefined)
    } else if (n.source === 'activities') store.update('activities', n.id, (a) => ({ reminderReadBy: [...a.reminderReadBy, user.id] }))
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
