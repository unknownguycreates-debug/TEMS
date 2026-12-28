import { useParams } from 'react-router-dom'
import { ProfileView } from '@/components/common/profile-view'
import { NotFound } from '@/pages/not-found'
import { useDB } from '@/store/store'

export default function MemberProfile() {
  const { id } = useParams()
  const student = useDB().students.find((s) => s.id === id)
  return student ? <ProfileView student={student} /> : <NotFound what="member" />
}
