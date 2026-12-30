import acropolis from '@/assets/logos/acropolis.png'
import csit from '@/assets/logos/csit.png'
import cyberSecurity from '@/assets/logos/cyber-security.png'
import studentBranch from '@/assets/logos/ieee-student-branch.png'
import tems from '@/assets/logos/ieee-tems.png'
import { fmtDate } from '@/lib/dates'

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

interface Certificate {
  student: string
  activity: string
  date: string
  advisor: string
}

/** One landscape A4 page. The PDF library loads only when someone downloads it. */
export async function downloadCertificate({ student, activity, date, advisor }: Certificate) {
  const [{ jsPDF }, chapter, ...partners] = await Promise.all([import('jspdf'), loadImage(tems), loadImage(studentBranch), loadImage(acropolis), loadImage(csit), loadImage(cyberSecurity)])
  const doc = new jsPDF({ orientation: 'landscape' })
  const middle = doc.internal.pageSize.getWidth() / 2
  const widthAt = (img: HTMLImageElement, height: number) => (img.naturalWidth / img.naturalHeight) * height

  doc.setDrawColor(0, 98, 155).setLineWidth(1).rect(10, 10, 277, 190)
  doc.setLineWidth(0.2).rect(13, 13, 271, 184)
  doc.addImage(chapter, 'PNG', middle - widthAt(chapter, 26) / 2, 21, widthAt(chapter, 26), 26)

  doc.setFont('helvetica', 'bold').setFontSize(28).setTextColor(11, 35, 65).text('Certificate of Participation', middle, 66, { align: 'center' })
  doc.setFont('helvetica', 'normal').setFontSize(13).setTextColor(86, 104, 128).text('This certifies that', middle, 80, { align: 'center' })
  doc.setFont('helvetica', 'bold').setFontSize(26).setTextColor(0, 98, 155).text(student, middle, 95, { align: 'center', maxWidth: 230 })
  doc.setFont('helvetica', 'normal').setFontSize(13).setTextColor(86, 104, 128).text('took part in', middle, 107, { align: 'center' })
  const title = doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(11, 35, 65).splitTextToSize(activity, 230) as string[]
  doc.text(title, middle, 119, { align: 'center' })
  doc.setFont('helvetica', 'normal').setFontSize(13).setTextColor(86, 104, 128).text(`held on ${fmtDate(date)}`, middle, 122 + title.length * 8, { align: 'center' })

  doc.setDrawColor(86, 104, 128).line(200, 160, 265, 160)
  doc.setFontSize(12).setTextColor(11, 35, 65).text(advisor, 232.5, 166, { align: 'center' })
  doc.setFontSize(10).setTextColor(86, 104, 128).text('Faculty Advisor', 232.5, 171, { align: 'center' })
  let x = 28
  for (const logo of partners) {
    doc.addImage(logo, 'PNG', x, 158, widthAt(logo, 11), 11)
    x += widthAt(logo, 11) + 8
  }
  doc.setFontSize(8).text('Prototype certificate made with sample data. Not issued by IEEE.', middle, 190, { align: 'center' })
  doc.save(`certificate-${`${student} ${activity}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.pdf`)
}
