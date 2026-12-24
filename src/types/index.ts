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

/** What the holder of a position can manage, on top of what every member sees. */
export type Tool = 'activities' | 'calendar' | 'reminders' | 'funding'

export interface Position extends Entity {
  name: string
  summary: string
  duties: string[]
  tools: Tool[]
  /** Student id, or empty when vacant. */
  holderId: string
  since: ISODate | ''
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

export type ActivityStatus = 'Proposed' | 'Approved' | 'Completed'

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
  /** Student ids of the members who conducted it. */
  conductedBy: string[]
  participants: { studentId: string; attendance: 'Pending' | 'Present' | 'Absent' }[]
  budget: BudgetLine[]
  report: string
  files: FileRef[]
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

/** "all", a stakeholder, or one student id. */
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
}

export type Collection = keyof Database

export interface Session {
  stakeholder: Stakeholder
  studentId: string
}
