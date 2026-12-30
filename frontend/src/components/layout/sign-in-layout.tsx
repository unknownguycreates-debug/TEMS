import type { ReactNode } from 'react'
import { Logo, MADE_BY, ManagedBy, PartnerLogos } from '@/components/layout/brand'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { PORTAL_NAME } from '@/lib/constants'

const PILLARS = [
  ['Plan.', 'The academic calendar and every branch activity in one place.'],
  ['Execute.', 'Positions with clear responsibilities, and reminders before each deadline.'],
  ['Track.', 'Activities conducted and attended, and how funds are used.'],
  ['Grow.', 'A profile for each member with verified achievements.'],
]

/** The frame of the sign-in and password pages. */
export function SignInLayout({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="bg-navy hidden flex-col justify-between p-12 text-white lg:flex xl:p-16">
        <h1 className="max-w-md text-4xl leading-tight font-semibold tracking-tight">{PORTAL_NAME}</h1>
        <dl className="max-w-md">
          {PILLARS.map(([word, text]) => (
            <div key={word} className="grid grid-cols-[7rem_1fr] items-baseline gap-4 border-t border-white/15 py-4">
              <dt className="text-xl font-semibold">{word}</dt>
              <dd className="text-white/75">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <main className="bg-card flex flex-col px-5 py-8 sm:px-10 lg:px-16">
        <div className="flex items-start justify-between gap-4">
          <Logo name="tems" className="h-20 sm:h-24 dark:rounded-lg dark:bg-white dark:p-2" />
          <ThemeToggle />
        </div>
        <div className="my-auto w-full max-w-lg py-8">
          <h1 className="text-xl font-semibold lg:hidden">{PORTAL_NAME}</h1>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight lg:mt-0">{title}</h2>
          <p className="text-muted-foreground mt-1">{text}</p>
          {children}
        </div>
        <footer>
          <PartnerLogos />
          <ManagedBy className="mt-4" />
          <p className="text-muted-foreground mt-0.5 text-xs">{MADE_BY}</p>
        </footer>
      </main>
    </div>
  )
}
