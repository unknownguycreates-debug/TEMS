import type { Database, Message, Stakeholder } from '@/types'

/** One private conversation per student, always with the Faculty Advisor. Oldest message first. */
export const conversationOf = (studentId: string, db: Database) => db.messages.filter((m) => m.studentId === studentId).sort((a, b) => a.date.localeCompare(b.date))

/** Messages still unread by the given side. */
export const unreadFor = (side: Stakeholder, db: Database, studentId?: string) => db.messages.filter((m) => m.from !== side && !m.read && (!studentId || m.studentId === studentId))

/** One line for lists and notifications. A message can be files only. */
export const previewOf = ({ body, files = [] }: Message) => body || (files.length > 1 ? `${files.length} files` : /^(image|video)\//.exec(files[0]?.type ?? '')?.[1].replace('image', 'Photo').replace('video', 'Video') || (files[0]?.name ?? ''))

/** The latest message of every conversation, newest first. */
export function latestMessages(db: Database): Message[] {
  const latest = new Map<string, Message>()
  for (const m of db.messages) if (!latest.has(m.studentId) || latest.get(m.studentId)!.date < m.date) latest.set(m.studentId, m)
  return [...latest.values()].sort((a, b) => b.date.localeCompare(a.date))
}

/** WhatsApp needs digits with a country code. Ten-digit numbers are taken as Indian. Returns "" when the number cannot work. */
export function whatsAppNumber(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '')
  const full = !phone.trim().startsWith('+') && digits.length === 10 ? `91${digits}` : digits
  return full.length >= 11 && full.length <= 15 ? full : ''
}
