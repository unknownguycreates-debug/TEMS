import { DEPARTMENTS } from '@/lib/constants'
import { fromToday } from '@/lib/dates'
import type { AcademicDate, AcademicKind, Achievement, AchievementType, Activity, Database, FileRef, Funding, Message, Notification, Reminder, Stakeholder, Student } from '@/types'

/**
 * Sample data only. People, IDs, links and amounts are fictional.
 * Dates are offsets from today so the demo always has upcoming and past records.
 */
const d = fromToday
const file = (name: string, kb: number): FileRef => ({ name, size: kb * 1024 })

export const DEMO_STUDENT_ID = 's6'

const NAMES = [
  'Aarav Sharma', 'Ananya Iyer', 'Rohan Verma', 'Priya Patel', 'Kabir Singh', 'Ishita Joshi', 'Aditya Malviya', 'Sneha Choudhary', 'Harsh Vardhan Rathore', 'Nandini Tiwari',
  'Yash Agrawal', 'Meera Nair', 'Devansh Gupta', 'Riya Jain', 'Arjun Solanki', 'Pooja Deshmukh', 'Kunal Mehta', 'Tanvi Kulkarni', 'Siddharth Rao', 'Aditi Mishra',
  'Vedant Pawar', 'Shreya Saxena', 'Manav Bhatia', 'Kavya Reddy', 'Nikhil Chouhan', 'Divya Raghuvanshi', 'Pranav Dubey', 'Anushka Sinha', 'Om Prajapati', 'Simran Kaur',
]
const INTERESTS = ['product management', 'machine learning', 'network security', 'cloud platforms', 'embedded systems', 'technical writing', 'data analytics', 'entrepreneurship']
const CODE: Record<string, string> = { CSIT: 'CI', 'Cyber Security': 'CY', 'Computer Science': 'CS', 'Information Technology': 'IT', Electronics: 'EC' }

const students: Student[] = NAMES.map((name, i) => {
  const department = i < 6 ? ['CSIT', 'Cyber Security', 'CSIT', 'Computer Science', 'Cyber Security', 'CSIT'][i] : DEPARTMENTS[[0, 1, 0, 2, 1, 3, 0, 4][i % 8]]
  const year = i < 6 ? [4, 3, 3, 3, 3, 2][i] : (i % 4) + 1
  return {
    id: `s${i + 1}`, name, department, year, photo: '',
    enrollment: `DEMO${27 - year}${CODE[department]}${101 + i}`,
    email: `${name.toLowerCase().split(' ').slice(0, 2).join('.')}@student.example.edu`,
    // Left empty on purpose: a made-up number could belong to a real person.
    phone: '',
    ieeeNo: `DEMO-${9801200 + i * 13}`,
    joined: d(-[610, 540, 505, 470, 420, 330, 290, 240, 180, 120][i % 10]),
    about: `Interested in ${INTERESTS[i % 8]} and ${INTERESTS[(i + 3) % 8]}.`,
  }
})

/** Deterministic pick so the same people appear on every reset. */
const roster = (start: number, count: number, done: boolean): Activity['participants'] =>
  Array.from({ length: count }, (_, k) => ({
    studentId: `s${((start + k * 7) % 30) + 1}`,
    attendance: !done ? 'Pending' : k % 7 === 6 ? 'Absent' : 'Present',
  }))

const activity = (a: Pick<Activity, 'id' | 'title' | 'category' | 'date' | 'description' | 'status'> & Partial<Activity>): Activity => ({
  time: '10:00', venue: '', seats: 60, conductedBy: [], participants: [], budget: [], report: '', files: [], proposedBy: '', remark: '', feedback: [], reminderReadBy: [], ...a,
})
const line = (id: string, head: string, planned: number, actual = 0) => ({ id, head, planned, actual })
const rated = (studentId: string, rating: number, comment: string) => ({ studentId, rating, comment })
const media = (slug: string) => [file(`${slug}-group-photo.jpg`, 2460), file(`${slug}-attendance.pdf`, 212)]

const activities: Activity[] = [
  activity({
    id: 'e1', title: 'Winter Hackathon: Build for Campus', category: 'Hackathon', date: d(16), time: '09:00', venue: 'Central Computing Lab, Block B', seats: 80, status: 'Approved',
    description: 'A 24-hour hackathon where teams of four build working tools for real problems on campus, from lab booking to bus tracking.',
    conductedBy: ['s1', 's3', 's5'], participants: roster(2, 22, false),
    budget: [line('b1', 'Meals and refreshments', 24000), line('b2', 'Prizes', 25000), line('b3', 'Printing and badges', 6000, 5400)],
  }),
  activity({
    id: 'e2', title: 'Expert Talk: Managing Technology Teams', category: 'Expert Talk', date: d(9), time: '14:00', venue: 'Seminar Hall 2', status: 'Approved',
    description: 'A practising engineering manager explains how product, design and engineering teams plan work and settle trade-offs.',
    conductedBy: ['s2'], participants: roster(7, 16, false), budget: [line('b1', 'Speaker memento', 2500), line('b2', 'Refreshments', 4500)],
  }),
  activity({
    id: 'e3', title: 'Workshop: Secure Web Applications', category: 'Workshop', date: d(27), venue: 'Cyber Security Lab', seats: 40, status: 'Proposed',
    description: 'A lab session on common web vulnerabilities, safe input handling and basic threat modelling.',
    proposedBy: 's5', conductedBy: ['s5', 's8'], budget: [line('b1', 'Trainer honorarium', 10000), line('b2', 'Lab handouts', 1800)],
  }),
  activity({
    id: 'e4', title: 'Industrial Visit: Automation Plant, Pithampur', category: 'Industrial Visit', date: d(44), seats: 45, status: 'Proposed',
    description: 'A guided visit to a manufacturing plant to see production planning, robotics cells and quality control.',
    proposedBy: 's3', conductedBy: ['s3', 's9'], budget: [line('b1', 'Bus hire', 18000)],
  }),
  activity({
    id: 'e12', title: 'Technical Poster Evening', category: 'Workshop', date: d(35), time: '15:00', seats: 30, status: 'Returned', proposedBy: 's6', remark: 'Add a venue, and say which software students need to bring.',
    description: 'Students turn a project into a one-page poster and get comments from seniors.', conductedBy: ['s6'],
  }),
  activity({
    id: 'e5', title: 'Women in Engineering Roundtable', category: 'Expert Talk', date: d(62), time: '11:00', venue: 'Seminar Hall 1', status: 'Approved',
    description: 'A moderated conversation with four women working in engineering, research and technology leadership.', conductedBy: ['s2', 's12'],
  }),
  activity({
    id: 'e6', title: 'Paper Writing Clinic', category: 'Workshop', date: d(-8), venue: 'Seminar Hall 1', seats: 40, status: 'Completed',
    description: 'Hands-on help with structure, citations and choosing a conference, using drafts students brought with them.',
    conductedBy: ['s3', 's12'], participants: roster(0, 19, true), budget: [line('b1', 'Refreshments', 3500, 3280), line('b2', 'Printed guides', 1500, 1650)],
    files: [file('paper-clinic-attendance.pdf', 188)],
    feedback: [rated('s1', 5, 'The citation exercise was the most useful part.'), rated('s8', 4, 'Please share the slides afterwards.'), rated('s15', 4, '')],
  }),
  activity({
    id: 'e7', title: 'AI Product Bootcamp', category: 'Workshop', date: d(-37), venue: 'Innovation Centre', status: 'Completed',
    description: 'Two days on framing a problem, testing a model and presenting a product case to a panel.',
    conductedBy: ['s1', 's5'], participants: roster(3, 24, true), budget: [line('b1', 'Trainer honorarium', 12000, 12000), line('b2', 'Meals', 14000, 13150), line('b3', 'Prizes', 9000, 9000)],
    report: 'Eleven teams presented a product case. Three teams are continuing their projects with faculty mentors. Participants asked for a follow-up session on deployment.', files: media('ai-bootcamp'),
    feedback: [rated('s4', 5, 'Good balance of theory and building.'), rated('s11', 3, 'The second day felt rushed.'), rated('s18', 5, 'I would like a follow-up on deployment.')],
  }),
  activity({
    id: 'e8', title: 'IEEE Day Open House', category: 'Awareness Drive', date: d(-80), venue: 'Main Atrium', seats: 200, status: 'Completed',
    description: 'Stalls, short talks and a help desk to introduce first and second year students to IEEE.',
    conductedBy: ['s2', 's6'], participants: roster(5, 27, true), budget: [line('b1', 'Stalls and printing', 9000, 8420), line('b2', 'Refreshments', 6000, 6310)],
    report: 'The open house drew strong first year interest. Several students asked for a membership fee explainer in Hindi.', files: media('ieee-day'),
  }),
  activity({
    id: 'e9', title: 'Capture the Flag: Campus Round', category: 'Competition', date: d(-112), venue: 'Cyber Security Lab', status: 'Completed',
    description: 'A beginner-friendly security contest with web, cryptography and forensics challenges.',
    conductedBy: ['s5', 's8'], participants: roster(1, 21, true), budget: [line('b1', 'Prizes', 15000, 15000), line('b2', 'Platform hosting', 3000, 2650)],
    report: 'The top two teams will represent the branch at the regional round. Beginners asked for a warm-up session before the next contest.', files: media('ctf-campus'),
  }),
  activity({
    id: 'e10', title: 'Orientation: Student Branch 101', category: 'Awareness Drive', date: d(-146), venue: 'Main Auditorium', seats: 150, status: 'Completed',
    description: 'An introduction to the branch, its teams and the year ahead.', conductedBy: ['s1', 's2', 's3'], participants: roster(4, 28, true),
    budget: [line('b1', 'Printing', 3000, 2700)], report: 'New members met the committee and chose the areas they want to work in.', files: media('orientation'),
  }),
  activity({
    id: 'e11', title: 'Annual Technical Symposium', category: 'Competition', date: d(-290), venue: 'Main Auditorium', seats: 200, status: 'Completed',
    description: 'The closing event of the last academic year, with paper presentations and project demos.', conductedBy: ['s1'], participants: roster(6, 26, true),
    budget: [line('b1', 'Prizes', 20000, 20000)], report: 'Judges praised the project demos.', files: media('symposium'),
  }),
]

const academicDate = (id: string, title: string, kind: AcademicKind, from: number, to?: number): AcademicDate => ({ id, title, kind, date: d(from), end: to === undefined ? '' : d(to) })
const academic: AcademicDate[] = [
  academicDate('c1', 'Odd semester begins', 'Semester', -158),
  academicDate('c2', 'Mid-semester tests', 'Exam', -92, -88),
  academicDate('c3', 'December committee meeting', 'Meeting', -7),
  academicDate('c4', 'Hackathon readiness meeting', 'Meeting', 3),
  academicDate('c5', 'Minor project submission', 'Submission', 6),
  academicDate('c6', 'Winter break', 'Holiday', 7, 10),
  academicDate('c7', 'Practical examinations', 'Exam', 19, 23),
  academicDate('c8', 'End-semester examinations', 'Exam', 30, 41),
  academicDate('c9', 'Even semester begins', 'Semester', 50),
  academicDate('c10', 'Major project proposal due', 'Submission', 70),
  academicDate('c11', 'Mid-semester tests', 'Exam', 104, 108),
]

let ach = 0
const achievement = (studentId: string, type: AchievementType, title: string, issuer: string, day: number, status: Achievement['status'] = 'Verified', description = ''): Achievement => ({
  id: `h${++ach}`, studentId, type, title, issuer, date: d(day), description, status, remark: status === 'Verified' ? 'Evidence checked' : '',
  evidence: [file(`${title.toLowerCase().replace(/[^a-z]+/g, '-').slice(0, 24)}.pdf`, 320 + ach * 11)],
})
const achievements: Achievement[] = [
  achievement('s1', 'Award', 'Best Student Project, Department Showcase', 'Department of CSIT', -128),
  achievement('s1', 'Competition', 'Finalist, State Innovation Challenge', 'State innovation cell (sample)', -64),
  achievement('s2', 'Certificate', 'Project Management Essentials', 'Online learning platform', -52),
  achievement('s2', 'Volunteering', 'Open house coordination, 18 hours', 'Student Branch', -80),
  achievement('s3', 'Research Publication', 'Attendance Forecasting for Campus Events', 'Undergraduate Paper Contest (sample)', -21, 'Verified', 'Accepted short paper, first author.'),
  achievement('s4', 'Certificate', 'Financial Modelling Basics', 'Online learning platform', -90),
  achievement('s4', 'Competition', 'Runner-up, Case Study Contest', 'Commerce forum (sample)', -33, 'Pending'),
  achievement('s5', 'Competition', 'Winner, Regional Security Quiz', 'Inter-college forum (sample)', -101),
  achievement('s5', 'Certificate', 'Web Application Security', 'Online learning platform', -58),
  achievement('s6', 'Certificate', 'Python for Data Analysis', 'Online learning platform', -19, 'Pending'),
  achievement('s6', 'Volunteering', 'Membership help desk, 12 hours', 'Student Branch', -80),
  achievement('s6', 'Award', 'Best First Year Volunteer', 'Student Branch', -240),
  achievement('s8', 'Competition', 'Second place, Capture the Flag', 'Student Branch', -112),
  achievement('s12', 'Research Publication', 'Low-cost Sensor Nodes for Water Quality', 'Student research forum (sample)', -70),
  achievement('s13', 'Research Publication', 'A Survey of Phishing Detection Methods', 'Student research forum (sample)', -14, 'Pending'),
  achievement('s17', 'Volunteering', 'Event photography, 15 hours', 'Student Branch', -37),
  achievement('s20', 'Award', 'Best Paper, Department Symposium', 'Department of CSIT', -290),
  achievement('s23', 'Certificate', 'Cloud Practitioner', 'Online learning platform', -58),
  achievement('s24', 'Competition', 'Third place, Regional Coding Relay', 'Inter-college forum (sample)', -26),
]

const funding: Funding[] = [
  { id: 'f1', title: 'Student Branch Activity Grant', provider: 'IEEE Section (sample)', type: 'IEEE Grant', amount: 60000, eligibility: 'Active branch with at least 20 members and reports filed on time.', deadline: d(11), status: 'Open', ownerId: 's4', received: 0, spending: [] },
  { id: 'f2', title: 'Hackathon Title Sponsor', provider: 'Malwa Software Works (sample)', type: 'Sponsorship', amount: 50000, eligibility: 'Event with 80 or more seats and logo placement.', deadline: d(4), status: 'Applied', ownerId: 's4', received: 0, spending: [] },
  { id: 'f3', title: 'Humanitarian Technology Project Fund', provider: 'IEEE programme (sample)', type: 'IEEE Grant', amount: 150000, eligibility: 'A student team with a faculty mentor and a community partner.', deadline: d(38), status: 'Open', ownerId: '', received: 0, spending: [] },
  { id: 'f4', title: 'Department Event Support', provider: 'Department of CSIT', type: 'Institute Funding', amount: 35000, eligibility: 'Department event with prior approval.', deadline: d(-60), status: 'Approved', ownerId: 's4', received: 35000, spending: [{ id: 'z1', date: d(-36), head: 'Bootcamp trainer', amount: 12000 }, { id: 'z2', date: d(-34), head: 'Bootcamp meals', amount: 8150 }] },
  { id: 'f5', title: 'Society Chapter Development Grant', provider: 'IEEE society (sample)', type: 'IEEE Grant', amount: 40000, eligibility: 'Student chapters formed in the last three years.', deadline: d(-120), status: 'Closed', ownerId: 's2', received: 40000, spending: [{ id: 'z1', date: d(-111), head: 'CTF prizes', amount: 15000 }, { id: 'z2', date: d(-79), head: 'Open house', amount: 14730 }, { id: 'z3', date: d(-37), head: 'Bootcamp prizes', amount: 9000 }] },
  { id: 'f6', title: 'Regional Travel Support', provider: 'IEEE region (sample)', type: 'IEEE Grant', amount: 30000, eligibility: 'Members presenting at a regional student congress.', deadline: d(-48), status: 'Rejected', ownerId: 's2', received: 0, spending: [] },
]

const reminder = (id: string, title: string, body: string, day: number, audience: string, by: string): Reminder => ({ id, title, body, date: d(day), audience, by, readBy: [] })
const notice = (id: string, title: string, body: string, audience: string, daysAgo: number, link: string): Notification => ({
  id, title, body, audience, link, date: new Date(Date.now() - daysAgo * 864e5 - 36e5).toISOString(), readBy: [],
})

const message = (id: string, studentId: string, from: Stakeholder, hoursAgo: number, body: string, read = true, link: Message['link'] = null): Message => ({
  id, studentId, from, body, read, link, date: new Date(Date.now() - hoursAgo * 36e5).toISOString(),
})

export function createSeed(): Database {
  return structuredClone<Database>({
    staff: [{ id: 'faculty', name: 'Prof. Vivek Kulkarni', title: 'Faculty Advisor', department: 'CSIT', email: 'vivek.kulkarni@faculty.example.edu', phone: '', photo: '', about: 'Guides the student branch and approves its activities, records and funding.' }],
    students,
    positions: [
      { id: 'l1', name: 'Chairperson', holderId: 's1', since: d(-160), history: [{ studentId: 's12', since: d(-525), until: d(-160) }], summary: 'Leads the student branch and coordinates its work.', duties: ['Prepare the annual activity plan', 'Coordinate the committee and review progress', 'Represent the branch in department meetings'] },
      { id: 'l2', name: 'Vice-Chair', holderId: 's2', since: d(-160), history: [{ studentId: 's11', since: d(-525), until: d(-160) }], summary: 'Supports the Chairperson and runs partnerships.', duties: ['Lead activities when the Chairperson is away', 'Find grants and sponsors', 'Invite speakers and experts'] },
      { id: 'l3', name: 'Secretary', holderId: 's3', since: d(-160), history: [{ studentId: 's1', since: d(-525), until: d(-160) }], summary: 'Keeps the branch organised and on record.', duties: ['Record attendance at every activity', 'Write activity reports', 'Keep the academic calendar up to date'] },
      { id: 'l4', name: 'Treasurer', holderId: 's4', since: d(-160), history: [{ studentId: 's2', since: d(-525), until: d(-160) }], summary: 'Plans budgets and accounts for spending.', duties: ['Prepare activity budgets', 'Record money received and spent', 'Report on how grants were used'] },
      { id: 'l5', name: 'Webmaster', holderId: 's5', since: d(-160), history: [], summary: 'Keeps members informed.', duties: ['Send reminders before activities and deadlines', 'Collect photographs from each activity', 'Help members complete their profiles'] },
    ],
    achievements,
    activities,
    academic,
    reminders: [
      reminder('r1', 'Hackathon readiness meeting', 'Conference Room, Block A at 4:00 PM. Bring your team status.', 2, 'student', 'Aarav Sharma'),
      reminder('r2', 'Hackathon sponsor deadline', 'The sponsor needs the final deck before the application closes.', 3, 's4', 'Prof. Vivek Kulkarni'),
      reminder('r3', 'Add your profile photo', 'Upload a formal portrait to your profile this week.', 0, 'student', 'Kabir Singh'),
      reminder('r4', 'Activity grant closes tomorrow', 'Check the budget and submit the Student Branch Activity Grant.', 10, 'all', 'Prof. Vivek Kulkarni'),
      reminder('r5', 'Practical examinations start next week', 'Finish lab records before the examinations begin.', 12, 'student', 'Rohan Verma'),
    ],
    notifications: [
      notice('n1', 'Activity to approve', 'Workshop: Secure Web Applications is waiting for your approval.', 'faculty', 0, '/activities/e3'),
      notice('n2', 'Achievement to verify', 'Ishita Joshi submitted "Python for Data Analysis".', 'faculty', 1, '/achievements'),
      notice('n3', 'Funding decision expected', 'Hackathon Title Sponsor closes in four days.', 'faculty', 2, '/funding/f2'),
      notice('n4', 'Registration is open', 'Winter Hackathon: Build for Campus. Teams of four.', 'student', 3, '/activities/e1'),
      notice('n6', 'Proposal needs changes', 'Technical Poster Evening. Add a venue, and say which software students need to bring.', 's6', 1, '/activities/e12'),
      notice('n5', 'Achievement waiting for review', 'Your certificate "Python for Data Analysis" is being checked.', 's6', 4, '/achievements'),
    ],
    funding,
    messages: [
      message('m1', 's6', 'faculty', 27, 'The poster evening is a good idea. Which room do you have in mind?', true, { label: 'Technical Poster Evening', to: '/activities/e12' }),
      message('m2', 's6', 'student', 26, 'Thank you. I was thinking of the Innovation Centre, if it is free that afternoon.'),
      message('m3', 's6', 'faculty', 3, 'It is free. Please add it to the proposal and resubmit.', false),
      message('m4', 's5', 'student', 5, 'Could you look at the workshop proposal before Tuesday? The trainer needs a confirmed date.', false, { label: 'Workshop: Secure Web Applications', to: '/activities/e3' }),
      message('m5', 's4', 'faculty', 50, 'Is the sponsor deck ready for the hackathon?'),
      message('m6', 's4', 'student', 48, 'Yes, I am checking the budget page once more and will finish it today.'),
    ],
  })
}
