import FacultyDashboard from '@/pages/dashboard/faculty'
import StudentDashboard from '@/pages/dashboard/student'
import { useCurrentUser } from '@/store/store'

export default function Dashboard() {
  const { student } = useCurrentUser()
  return student ? <StudentDashboard me={student} /> : <FacultyDashboard />
}
