import { Mail, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { whatsAppNumber } from '@/lib/messages'
import { openStudentForm } from '@/lib/record-forms'
import type { Student } from '@/types'

/** Opens WhatsApp or the mail app with the student's own details. Nothing is sent until the Faculty Advisor presses send there. */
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
      {s.email && <Button variant="outline" size="sm" asChild><a href={`mailto:${encodeURIComponent(s.email).replace('%40', '@')}?subject=${encodeURIComponent('IEEE student branch')}${text ? `&body=${encodeURIComponent(text)}` : ''}`}><Mail />Email</a></Button>}
    </div>
  )
}
