import type { Answer, Applicant, Opportunity } from '@/types'

interface Question {
  question: string
  long?: boolean
  number?: boolean
  hint?: string
}
interface ApplicationForm {
  questions: Question[]
  /** Asked for when the opportunity names no documents itself. */
  documents: string
}

const GRANT: ApplicationForm = {
  questions: [
    { question: 'Project or activity the grant is for' },
    { question: 'What you will spend the money on', long: true },
    { question: 'Amount you need (₹)', number: true },
  ],
  documents: 'Project proposal or budget',
}
/** What an application is asked for, by the type of opportunity. Keep it the same as ApplicationForm.java in the backend, which checks it. */
const FORMS: Record<string, ApplicationForm> = {
  Grant: GRANT,
  Scholarship: {
    questions: [
      { question: 'Latest CGPA or percentage' },
      { question: 'Achievements that support your application', long: true },
      { question: 'Other scholarships you receive now', hint: 'Write None if you have none' },
    ],
    documents: 'Latest marksheet',
  },
  'Travel grant': {
    questions: [
      { question: 'Event you want to attend' },
      { question: 'Its dates and place' },
      { question: 'Your part in it', hint: 'For example, presenting a paper' },
      { question: 'Travel and registration cost (₹)', number: true },
    ],
    documents: 'Invitation or acceptance letter',
  },
  Competition: {
    questions: [
      { question: 'Team name and members', hint: 'Write Individual if you enter alone' },
      { question: 'Your idea in short', long: true },
    ],
    documents: 'Idea document',
  },
  'Call for papers': {
    questions: [{ question: 'Paper title' }, { question: 'Authors' }, { question: 'Abstract', long: true }],
    documents: 'Paper or abstract',
  },
}

export const APPLICATION_NUMBER = 'Application number'
export const formOf = (o: Opportunity) => FORMS[o.type] ?? GRANT
export const documentsOf = (o: Opportunity) => o.documents || (o.applyOn === 'Portal' ? formOf(o).documents : 'See the official page')

/** Applications sent before there were questions have one statement instead. */
export const answersOf = (a: Applicant): Answer[] => (a.answers?.length ? a.answers : a.statement ? [{ question: 'Why are you applying?', answer: a.statement }] : [])
