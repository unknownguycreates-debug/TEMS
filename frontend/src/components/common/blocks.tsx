import { Inbox, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export function PageHeader({ title, description, actions, badge }: { title: string; description?: string; actions?: ReactNode; badge?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && <p className="text-muted-foreground mt-1 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Panel({ title, description, action, children, className, flush }: {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  /** Remove inner padding, for tables and lists that draw their own rows. */
  flush?: boolean
}) {
  return (
    <section className={cn('bg-card flex min-w-0 flex-col rounded-lg border', className)}>
      {title && (
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="text-muted-foreground mt-0.5 text-[13px]">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn('min-w-0 flex-1', flush ? 'overflow-hidden rounded-b-lg' : title ? 'px-5 pb-5' : 'p-5')}>{children}</div>
    </section>
  )
}

export const PanelLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="text-primary focus-visible:ring-ring rounded-sm text-[13px] font-medium outline-none hover:underline focus-visible:ring-2">
    {children}
  </Link>
)

export interface Stat {
  label: string
  value: ReactNode
  note?: string
  to?: string
}

/** Headline numbers share one surface instead of a card each. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <section aria-label="Key numbers" className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-lg border md:grid-cols-[repeat(var(--cols),minmax(0,1fr))]" style={{ '--cols': stats.length > 6 ? stats.length / 2 : stats.length } as React.CSSProperties}>
      {stats.map((s, i) => {
        const body = (
          <>
            <span className="text-muted-foreground block text-[13px]">{s.label}</span>
            <span className="mt-1 block text-2xl font-semibold tracking-tight">{s.value}</span>
            {s.note && <span className="text-muted-foreground mt-0.5 block text-xs">{s.note}</span>}
          </>
        )
        const cls = cn('bg-card block min-w-0 px-4 py-4 md:px-5', i === stats.length - 1 && stats.length % 2 && 'col-span-2 md:col-span-1')
        return s.to ? (
          <Link key={s.label} to={s.to} className={cn(cls, 'hover:bg-accent/60 focus-visible:ring-ring outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset')}>
            {body}
          </Link>
        ) : (
          <div key={s.label} className={cls}>{body}</div>
        )
      })}
    </section>
  )
}

export function EmptyState({ title, body, action, icon: Icon = Inbox }: { title: string; body?: string; action?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <Icon className="text-muted-foreground size-6" strokeWidth={1.5} aria-hidden />
      <p className="mt-3 font-semibold">{title}</p>
      {body && <p className="text-muted-foreground mt-1 max-w-sm">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function PersonAvatar({ name, photo, className }: { name: string; photo?: string; className?: string }) {
  const shape = cn('bg-secondary text-secondary-foreground inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', className)
  return photo ? <img src={photo} alt="" className={cn(shape, 'object-cover object-top')} /> : <span aria-hidden className={shape}>{initials(name)}</span>
}

/** Portrait frame for profiles and the member directory. */
export function Portrait({ name, photo, className }: { name: string; photo: string; className?: string }) {
  const shape = cn('aspect-[4/5] w-full overflow-hidden', className)
  return photo ? (
    <img src={photo} alt={`Portrait of ${name}`} className={cn(shape, 'object-cover')} />
  ) : (
    <div role="img" aria-label={`${name}, no photo yet`} className={cn(shape, 'bg-secondary text-secondary-foreground/70 flex items-center justify-center text-4xl font-semibold')}>{initials(name)}</div>
  )
}

export function Person({ name, detail, photo }: { name: string; detail?: ReactNode; photo?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <PersonAvatar name={name} photo={photo} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        {detail && <span className="text-muted-foreground block truncate text-xs">{detail}</span>}
      </span>
    </span>
  )
}

export function Meter({ value, label, showValue = true, tone = 'primary', className }: { value: number; label: string; showValue?: boolean; tone?: 'primary' | 'danger' | 'success'; className?: string }) {
  const v = Math.min(100, Math.max(0, Math.round(value)))
  return (
    <span className={cn('flex min-w-24 items-center gap-2', className)}>
      <span role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="bg-muted block h-1.5 flex-1 overflow-hidden rounded-full">
        <span className={cn('block h-full rounded-full', { primary: 'bg-primary', danger: 'bg-destructive', success: 'bg-chart-3' }[tone])} style={{ width: `${v}%` }} />
      </span>
      {showValue && <span className="text-muted-foreground w-9 shrink-0 text-right text-xs whitespace-nowrap tabular-nums">{v}%</span>}
    </span>
  )
}

export function Facts({ items, columns = 2 }: { items: [string, ReactNode][]; columns?: 1 | 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-8 gap-y-4', columns > 1 && 'sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-muted-foreground text-[13px]">{k}</dt>
          <dd className="mt-0.5 font-medium break-words">{v || 'Not added'}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Tabs that are real nested routes, so each view has its own address. */
export function RouteTabs({ tabs, label }: { tabs: { to: string; label: string; end?: boolean; count?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="border-b">
      <div className="-mb-px flex gap-5 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => cn('focus-visible:ring-ring flex items-center gap-1.5 border-b-2 px-0.5 py-2.5 font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset', isActive ? 'border-primary text-primary' : 'text-muted-foreground hover:text-foreground border-transparent')}>
            {t.label}
            {!!t.count && <span className="bg-muted text-muted-foreground rounded-sm px-1.5 text-xs">{t.count}</span>}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

/** Compact list used in dashboards and side panels. */
export function RowList<T extends { id: string }>({ rows, render, empty }: { rows: T[]; render: (row: T) => { to?: string; title: ReactNode; detail?: ReactNode; aside?: ReactNode }; empty: string }) {
  if (!rows.length) return <p className="text-muted-foreground px-5 pt-1 pb-6">{empty}</p>
  return (
    <ul className="divide-y border-t">
      {rows.map((row) => {
        const r = render(row)
        const body = (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{r.title}</span>
              {r.detail && <span className="text-muted-foreground block truncate text-[13px]">{r.detail}</span>}
            </span>
            {r.aside && <span className="shrink-0">{r.aside}</span>}
          </>
        )
        return (
          <li key={row.id}>
            {r.to ? (
              <Link to={r.to} className="hover:bg-accent/60 focus-visible:ring-ring flex items-center gap-3 px-5 py-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset">{body}</Link>
            ) : (
              <div className="flex items-center gap-3 px-5 py-3">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
