import type { CalendarEvent, YearCalendar } from '@/lib/calendar-email'
import { PORTAL_NAME } from '@/lib/constants'
import { fmtDate } from '@/lib/dates'
import type { Opportunity, Reminder, Task } from '@/types'

export type TemplateId = 'blank' | 'assigned' | 'due' | 'overdue' | 'changes' | 'praise' | 'opportunity' | 'reminder' | 'event' | 'calendar'
export const EMAIL_TEMPLATES: { id: TemplateId; label: string; about?: 'task' | 'opportunity' | 'reminder' | 'event' | 'calendar' }[] = [
  { id: 'blank', label: 'Blank email' },
  { id: 'assigned', label: 'New task assigned', about: 'task' },
  { id: 'due', label: 'Due date reminder', about: 'task' },
  { id: 'overdue', label: 'Overdue task', about: 'task' },
  { id: 'changes', label: 'Proof needs changes', about: 'task' },
  { id: 'praise', label: 'Well done', about: 'task' },
  { id: 'opportunity', label: 'New opportunity to apply for', about: 'opportunity' },
  { id: 'reminder', label: 'Reminder', about: 'reminder' },
  { id: 'event', label: 'Calendar event', about: 'event' },
  { id: 'calendar', label: 'Academic calendar', about: 'calendar' },
]

interface Context {
  /** Student name, or empty when the email goes to several people. */
  name: string
  advisor: string
  task?: Task
  opportunity?: Opportunity
  reminder?: Reminder
  event?: CalendarEvent
  calendar?: YearCalendar
}

export function fillTemplate(id: TemplateId, { name, advisor, task: t, opportunity: o, reminder: r, event: e, calendar: c }: Context) {
  const wrap = (subject: string, ...lines: string[]) => ({ subject, body: [`Hello ${name.split(' ')[0] || 'everyone'},`, ...lines, `Regards,\n${advisor}\nFaculty Advisor`].join('\n\n') })
  if (t && id === 'assigned') return wrap(`New task: ${t.title}`, `I have assigned you a task: ${t.title}.`, t.description, `Please finish it by ${fmtDate(t.due)} and upload this proof in the portal: ${t.proofNeeded}`)
  if (t && id === 'due') return wrap(`Reminder: ${t.title} is due on ${fmtDate(t.due)}`, `Your task "${t.title}" is due on ${fmtDate(t.due)}.`, `When you finish, upload this proof in the portal: ${t.proofNeeded}`)
  if (t && id === 'overdue') return wrap(`Overdue: ${t.title}`, `Your task "${t.title}" was due on ${fmtDate(t.due)}, and I have not received your proof yet.`, 'Please upload it in the portal today, or reply and tell me what is holding you up.')
  if (t && id === 'changes') return wrap(`Changes needed: ${t.title}`, `I have checked your proof for "${t.title}". It needs a change before I can accept it.`, t.remark || 'Please see my note in the portal.', 'Upload the new proof in the portal when it is ready.')
  if (t && id === 'praise') return wrap(`Well done: ${t.title}`, `Thank you for your work on "${t.title}". It was done well, and it helped the branch.`)
  if (o && id === 'opportunity')
    return wrap(`Opportunity: ${o.title}`, `${o.title} from ${o.provider} is open${o.deadline ? ` until ${fmtDate(o.deadline)}` : ''}.`, o.description, `Official page: ${o.link}`, `See the details and apply through the Digital Locker in the ${PORTAL_NAME}.`)
  if (r && id === 'reminder') return wrap(`Reminder: ${r.title}`, `Reminder: ${r.title}`, r.body)
  if (e && id === 'event')
    return wrap(`On the calendar: ${e.title}`, `${e.title}\n${e.when}`, ...(e.details ? [e.details] : []), e.activity ? `Registration is open. Register under Activities in the ${PORTAL_NAME}.` : `This date is on the academic calendar in the ${PORTAL_NAME}.`)
  if (c && id === 'calendar') {
    const list = (heading: string, events: CalendarEvent[]) => (events.length ? [`${heading}\n${events.map((x) => `- ${x.title}: ${x.when}`).join('\n')}`] : [])
    return wrap(`Academic calendar ${c.title}`, `These are the dates still to come in the ${c.title} academic year.`, ...list('College dates', c.events.filter((x) => !x.activity)), ...list('Branch activities', c.events.filter((x) => x.activity)), `The ${PORTAL_NAME} always has the latest dates.`)
  }
  return wrap('IEEE student branch', '')
}
