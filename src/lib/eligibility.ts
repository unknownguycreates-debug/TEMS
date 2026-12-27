import type { Opportunity, Student } from '@/types'

export const isEligible = (o: Opportunity, s: Student) => s.year >= o.minYear && (!o.departments.length || o.departments.includes(s.department))
export const eligibilityOf = (o: Opportunity) => `${o.departments.length ? o.departments.join(', ') : 'All departments'}, ${o.minYear > 1 ? `year ${o.minYear} and above` : 'all years'}`
