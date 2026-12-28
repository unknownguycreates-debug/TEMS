import { Mail, MessageCircle } from 'lucide-react'
import { openEmail } from '@/components/common/email-dialog'
import { Button } from '@/components/ui/button'
import { whatsAppNumber } from '@/lib/messages'
import { openStudentForm } from '@/lib/record-forms'
import type { Student } from '@/types'

/** WhatsApp opens with the student's number, email with a choice of templates. Nothing is sent until the Faculty Advisor presses send in that app. */
export function ContactButtons({ student: s, draft = '' }: { student: Student; draft?: string }) {
  const number = whatsAppNumber(s.phone)
  const text = draft.trim()
  return (
    <div className="flex flex-wrap gap-2">
      {number ? (
        <Button variant="outline" size="sm" asChild><a href={`https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button>
      ) : (
        <Button variant="outline" size="sm" onClick={() => openStudentForm(s)}><MessageCircle />Add phone for WhatsApp</Button>
      )}
      <Button variant="outline" size="sm" onClick={() => openEmail({ to: [s.id], text })}><Mail />Email</Button>
    </div>
  )
}
