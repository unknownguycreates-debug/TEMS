import type { Position, Session, Tool } from '@/types'

/** Holding a position unlocks its tools. Approving, verifying and assigning stay with the Faculty Advisor. */
export type Permission = Tool | 'approve'

export function permissionsFor(session: Session | null, positions: Position[]): Set<Permission> {
  if (!session) return new Set()
  if (session.stakeholder === 'faculty') return new Set<Permission>(['activities', 'calendar', 'reminders', 'funding', 'approve'])
  return new Set(positions.filter((p) => p.holderId === session.studentId).flatMap((p) => p.tools))
}
