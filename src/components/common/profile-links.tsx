import { ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Links to the GitHub and LinkedIn profiles a person has added. Shows nothing when there are none. */
export function ProfileLinks({ person, className }: { person: { name: string; github?: string; linkedin?: string }; className?: string }) {
  const links = [['GitHub', person.github], ['LinkedIn', person.linkedin]].filter(([, url]) => url)
  if (!links.length) return null
  return (
    <div className={cn('flex flex-wrap gap-x-5 gap-y-1', className)}>
      {links.map(([site, url]) => (
        <a key={site} href={url} target="_blank" rel="noopener noreferrer" aria-label={`${person.name} on ${site}`} className="text-primary inline-flex items-center gap-1.5 font-medium hover:underline">
          {site}<ExternalLink className="size-3.5" aria-hidden />
        </a>
      ))}
    </div>
  )
}
