import acropolis from '@/assets/logos/acropolis.png'
import csit from '@/assets/logos/csit.png'
import cyberSecurity from '@/assets/logos/cyber-security.png'
import studentBranch from '@/assets/logos/ieee-student-branch.png'
import tems from '@/assets/logos/ieee-tems.png'
import { BACKEND } from '@/lib/api'
import { cn } from '@/lib/utils'

/** The branch logos exactly as supplied. They always sit on white. */
export const LOGOS = {
  tems: { src: tems, alt: 'IEEE TEMS Student Branch Chapter, Acropolis' },
  studentBranch: { src: studentBranch, alt: 'IEEE Student Branch, Acropolis, Indore' },
  acropolis: { src: acropolis, alt: 'Acropolis, Enlightening Wisdom' },
  csit: { src: csit, alt: 'Computer Science and Information Technology' },
  cyberSecurity: { src: cyberSecurity, alt: 'Department of Cyber Security' },
}

export function Logo({ name, className }: { name: keyof typeof LOGOS; className?: string }) {
  return <img src={LOGOS[name].src} alt={LOGOS[name].alt} className={cn('w-auto object-contain', className)} />
}

export function PartnerLogos({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-8 gap-y-3', className)}>
      <Logo name="acropolis" className="h-10" />
      <Logo name="studentBranch" className="h-11" />
      <Logo name="csit" className="h-12" />
      <Logo name="cyberSecurity" className="h-10" />
    </div>
  )
}

/** Who runs the portal and who made it. The demo also says that its people are made up. */
export function Credits({ className }: { className?: string }) {
  return (
    <div className={cn('text-muted-foreground grid gap-0.5 text-xs', className)}>
      <p>{BACKEND ? '' : 'Demo with sample data. '}Managed by the IEEE TEMS Student Branch Chapter, AITR, Indore.</p>
      <p>© Team CORE_401</p>
    </div>
  )
}
