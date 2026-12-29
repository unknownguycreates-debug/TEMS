import { Pencil } from 'lucide-react'
import { Facts, Panel } from '@/components/common/blocks'
import { PhotoUpload } from '@/components/common/photo-upload'
import { ProfileLinks } from '@/components/common/profile-links'
import { ProfileHeader, ProfileView } from '@/components/common/profile-view'
import { Button } from '@/components/ui/button'
import { savePhoto } from '@/lib/account'
import { BACKEND } from '@/lib/api'
import { openOwnDetailsForm } from '@/lib/record-forms'
import { store, useCurrentUser } from '@/store/store'
import type { Staff } from '@/types'

export default function MyProfile() {
  const { student, staff: me } = useCurrentUser()
  if (student) return <ProfileView student={student} />
  if (!me) return null
  const patch = (change: Partial<Staff>) => store.update('staff', me.id, change)
  return (
    <div className="grid grid-cols-1 gap-6">
      <ProfileHeader
        name={me.name} photo={me.photo} about={me.about} role={me.title} detail={`Department of ${me.department}`}
        links={<ProfileLinks person={me} className="mt-2.5" />}
        controls={<PhotoUpload photo={me.photo} onChange={(photo) => (BACKEND ? savePhoto(photo) : patch({ photo }))} />}
        action={<Button variant="outline" onClick={() => openOwnDetailsForm(me, patch)}><Pencil />Edit my details</Button>}
      />
      <Panel title="Details"><Facts items={[['Email', me.email], ['Phone', me.phone]]} /></Panel>
    </div>
  )
}
