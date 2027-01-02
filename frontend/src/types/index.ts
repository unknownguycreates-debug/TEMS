/** The two stakeholders. The Faculty Advisor also approves and reports for the department. */
export type Stakeholder = 'faculty' | 'student'

/** Dates are stored as yyyy-MM-dd strings so they survive localStorage unchanged. */
export type ISODate = string

export interface Entity {
  id: string
}

export interface FileRef {
  /** Key of the stored file. Sample records have none. */
  id?: string
  /** Media type, such as image/png. */
  type?: string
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
  /** Full profile links. */
  github?: string
  linkedin?: string
}

export interface Student extends Person {
  enrollment: string
  department: string
  year: number
  ieeeNo: string
  joined: ISODate
  /** Whether the member can sign in. Set only with the backend, and only for the Faculty Advisor. */
  account?: 'ACTIVE' | 'INVITED' | 'OFF'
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
  /** An archived one was verified by mistake. Only its student and the Faculty Advisor still see it. */
  status: 'Pending' | 'Verified' | 'Rejected' | 'Archived'
  remark: string
}

export type ActivityStatus = 'Proposed' | 'Returned' | 'Approved' | 'Completed'

export interface BudgetLine {
  id: string
  head: string
  planned: number
  actual: number
  /** Bills and receipts. */
  files?: FileRef[]
}

export type Attendance = 'Pending' | 'Present' | 'Absent'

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
  participants: { studentId: string; attendance: Attendance }[]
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

/** "all", a stakeholder, one student id, "activity:<id>" for the members registered for it, or "opportunity:<id>" for the members who can apply. */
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
  files?: FileRef[]
}

export type FundingStatus = 'Open' | 'Applied' | 'Approved' | 'Rejected' | 'Closed'

export interface Funding extends Entity {
  title: string
  provider: string
  type: 'IEEE Grant' | 'Sponsorship' | 'Institute Funding'
  amount: number
  eligibility: string
  /** Page where applications are made. Empty when there is none. */
  link: string
  deadline: ISODate
  /** Where the branch stands with it. Students only see whether it is still open. */
  status: FundingStatus
  ownerId: string
  received: number
  /** Proof of the money received, such as a payment confirmation. */
  files?: FileRef[]
  spending: { id: string; date: ISODate; head: string; amount: number; files?: FileRef[] }[]
}

/** A fixed stretch of work, usually two weeks. */
export interface Sprint extends Entity {
  name: string
  goal: string
  start: ISODate
  end: ISODate
}

export type TaskStatus = 'To do' | 'In progress' | 'In review' | 'Done'

export interface Task extends Entity {
  sprintId: string
  studentId: string
  title: string
  description: string
  proofNeeded: string
  due: ISODate
  priority: 'High' | 'Medium' | 'Low'
  points: number
  status: TaskStatus
  proof: { files: FileRef[]; link: string; note: string; date: ISODate } | null
  /** Why the proof was sent back. */
  remark: string
  doneOn: ISODate | ''
}

export interface Answer {
  question: string
  answer: string
}

export interface Applicant {
  studentId: string
  date: ISODate
  /** Only in applications sent before there were questions. */
  statement?: string
  answers?: Answer[]
  files: FileRef[]
  status: 'Applied' | 'Shortlisted' | 'Selected' | 'Not selected'
}

/** A grant, scholarship or similar for students. Members see it only once it is verified. */
export interface Opportunity extends Entity {
  title: string
  provider: string
  type: string
  description: string
  amount: string
  /** Empty when there is no fixed last date. */
  deadline: ISODate | ''
  link: string
  applyOn: 'Portal' | 'Official site'
  /** Empty means all departments. */
  departments: string[]
  minYear: number
  documents: string
  status: 'To verify' | 'Verified' | 'Declined' | 'Closed'
  /** Student id, or empty when the Faculty Advisor added it. */
  suggestedBy: string
  remark: string
  applicants: Applicant[]
}

/** Started by the Faculty Advisor at any time. It is not tied to an activity. */
export interface AttendanceSession extends Entity {
  title: string
  date: ISODate
  startedAt: string
  /** Empty once the session has ended. */
  code: string
  /** Everyone expected at the session. */
  members: { studentId: string; status: Attendance }[]
}

export interface EventTask extends Entity {
  title: string
  studentId: string
  due: ISODate
  status: 'To do' | 'In progress' | 'Done'
}

/** A temporary workspace for one activity. Registrations and attendance stay on the activity itself. */
export interface EventDashboard extends Entity {
  activityId: string
  /** Student ids of the members who can open it. */
  team: string[]
  status: 'Open' | 'Closed'
  /** Attendance code while attendance is open. */
  code: string
  tasks: EventTask[]
  updates: { id: string; by: string; body: string; date: string }[]
  files: FileRef[]
}

/** Saved when an event is closed. Names are copied, so it outlives the dashboard. */
export interface EventReport extends Entity {
  activityId: string
  title: string
  category: string
  date: ISODate
  venue: string
  seats: number
  closedOn: ISODate
  team: string[]
  members: { name: string; department: string; attendance: Attendance }[]
  tasks: { title: string; by: string; status: EventTask['status'] }[]
  updates: number
  files: FileRef[]
  planned: number
  spent: number
}

export interface Resource extends Entity {
  title: string
  category: string
  description: string
  link: string
  files: FileRef[]
  date: ISODate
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
  sprints: Sprint[]
  tasks: Task[]
  opportunities: Opportunity[]
  sessions: AttendanceSession[]
  events: EventDashboard[]
  eventReports: EventReport[]
  resources: Resource[]
}

export type Collection = keyof Database

export interface Session {
  stakeholder: Stakeholder
  studentId: string
  /** With the backend: which staff member signed in. */
  staffId?: string
}
