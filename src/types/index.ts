/** The two stakeholders. The Faculty Advisor also approves and reports for the department. */
export type Stakeholder = 'faculty' | 'student'

/** Dates are stored as yyyy-MM-dd strings so they survive localStorage unchanged. */
export type ISODate = string

export interface Entity {
  id: string
}

export interface FileRef {
  name: string
  size: number
}

interface Person extends Entity {
  name: string
  email: string
  phone: string
  /** Portrait as a small JPEG data URL, or empty until one is uploaded. */
  photo: string
  about: string
}

export interface Student extends Person {
  enrollment: string
  department: string
  year: number
  ieeeNo: string
  joined: ISODate
}

export interface Staff extends Person {
  title: string
  department: string
}

export interface Position extends Entity {
  name: string
  summary: string
  duties: string[]
  /** Student id, or empty when vacant. */
  holderId: string
  since: ISODate | ''
  /** Earlier holders, latest first. */
  history: { studentId: string; since: ISODate; until: ISODate }[]
}

export type AchievementType = 'Award' | 'Competition' | 'Research Publication' | 'Certificate' | 'Volunteering'

export interface Achievement extends Entity {
  studentId: string
  type: AchievementType
  title: string
  issuer: string
  date: ISODate
  description: string
  evidence: FileRef[]
  status: 'Pending' | 'Verified' | 'Rejected'
  remark: string
}

export type ActivityStatus = 'Proposed' | 'Returned' | 'Approved' | 'Completed'

export interface BudgetLine {
  id: string
  head: string
  planned: number
  actual: number
}

export interface Activity extends Entity {
  title: string
  category: string
  description: string
  date: ISODate
  time: string
  venue: string
  seats: number
  status: ActivityStatus
  /** Student id, or empty when the Faculty Advisor added it. */
  proposedBy: string
  /** Why the proposal was sent back. */
  remark: string
  /** Student ids of the members who conducted it. */
  conductedBy: string[]
  participants: { studentId: string; attendance: 'Pending' | 'Present' | 'Absent' }[]
  budget: BudgetLine[]
  report: string
  files: FileRef[]
  /** Rating from 1 to 5, by members who were present. */
  feedback: { studentId: string; rating: number; comment: string }[]
  /** Who has read the automatic reminder for this activity. */
  reminderReadBy: string[]
}

export type AcademicKind = 'Semester' | 'Exam' | 'Submission' | 'Meeting' | 'Holiday'

/** College dates that are not branch activities. */
export interface AcademicDate extends Entity {
  title: string
  kind: AcademicKind
  date: ISODate
  /** Last day, for dates that run longer than one day. */
  end: ISODate | ''
}

/** "all", a stakeholder, one student id, or "activity:<id>" for the members registered for it. */
export type Audience = string

export interface Reminder extends Entity {
  title: string
  body: string
  date: ISODate
  audience: Audience
  by: string
  readBy: string[]
}

export interface Notification extends Entity {
  title: string
  body: string
  date: string
  link: string
  audience: Audience
  readBy: string[]
}

/** Part of the private conversation between one student and the Faculty Advisor. */
export interface Message extends Entity {
  studentId: string
  from: Stakeholder
  body: string
  date: string
  /** Read by the other side. */
  read: boolean
  link: { label: string; to: string } | null
}

export type FundingStatus = 'Open' | 'Applied' | 'Approved' | 'Rejected' | 'Closed'

export interface Funding extends Entity {
  title: string
  provider: string
  type: 'IEEE Grant' | 'Sponsorship' | 'Institute Funding'
  amount: number
  eligibility: string
  deadline: ISODate
  status: FundingStatus
  ownerId: string
  received: number
  spending: { id: string; date: ISODate; head: string; amount: number }[]
}

export interface Database {
  staff: Staff[]
  students: Student[]
  positions: Position[]
  achievements: Achievement[]
  activities: Activity[]
  academic: AcademicDate[]
  reminders: Reminder[]
  notifications: Notification[]
  funding: Funding[]
  messages: Message[]
}

export type Collection = keyof Database

export interface Session {
  stakeholder: Stakeholder
  studentId: string
}
