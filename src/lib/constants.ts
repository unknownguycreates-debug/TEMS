import type { AcademicKind, AchievementType, FundingStatus, Tool } from '@/types'

export const PORTAL_NAME = 'IEEE Student Branch Management Portal'
export const PORTAL_TAGLINE = 'Plan. Execute. Track. Grow.'
export const FACULTY_LABEL = 'Faculty Advisor'
export const STUDENT_LABEL = 'Member Student'

export const DEPARTMENTS = ['CSIT', 'Cyber Security', 'Computer Science', 'Information Technology', 'Electronics']
export const ACTIVITY_CATEGORIES = ['Workshop', 'Expert Talk', 'Hackathon', 'Competition', 'Industrial Visit', 'Awareness Drive']
export const ACHIEVEMENT_TYPES: AchievementType[] = ['Award', 'Competition', 'Research Publication', 'Certificate', 'Volunteering']
export const ACADEMIC_KINDS: AcademicKind[] = ['Semester', 'Exam', 'Submission', 'Meeting', 'Holiday']
export const FUNDING_TYPES = ['IEEE Grant', 'Sponsorship', 'Institute Funding']
export const FUNDING_STATUSES: FundingStatus[] = ['Open', 'Applied', 'Approved', 'Rejected', 'Closed']
export const TOOLS: { value: Tool; label: string }[] = [
  { value: 'activities', label: 'Activities and attendance' },
  { value: 'calendar', label: 'Academic calendar' },
  { value: 'reminders', label: 'Reminders to members' },
  { value: 'funding', label: 'Funding and budgets' },
]
