import { addDays, addMonths, addWeeks, endOfMonth, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { fmtTime, toISO, today } from '@/lib/dates'
import { cn } from '@/lib/utils'

export type CalendarKind = 'activity' | 'academic' | 'funding'
export interface CalendarItem {
  id: string
  date: string
  time?: string
  title: string
  kind: CalendarKind
  to: string
}

const STYLE: Record<CalendarKind, { label: string; chip: string; dot: string }> = {
  activity: { label: 'Activities', chip: 'bg-primary text-primary-foreground hover:bg-primary/90', dot: 'bg-primary' },
  academic: { label: 'College dates', chip: 'bg-success-soft text-success hover:bg-success-soft/70', dot: 'bg-chart-3' },
  funding: { label: 'Funding deadlines', chip: 'bg-warning-soft text-warning hover:bg-warning-soft/70', dot: 'bg-chart-2' },
}

/** Month and week calendar, with a day list on phones. */
export function CalendarView({ items, mode, onAdd }: { items: CalendarItem[]; mode: 'month' | 'week'; onAdd?: (date: string) => void }) {
  const [anchor, setAnchor] = useState(new Date())
  const start = startOfWeek(mode === 'month' ? startOfMonth(anchor) : anchor, { weekStartsOn: 1 })
  const count = mode === 'week' ? 7 : (startOfWeek(endOfMonth(anchor), { weekStartsOn: 1 }).getTime() - start.getTime()) / 864e5 > 28 ? 42 : 35
  const days = Array.from({ length: count }, (_, i) => addDays(start, i))
  const move = (n: number) => setAnchor(mode === 'month' ? addMonths(anchor, n) : addWeeks(anchor, n))
  const kinds = [...new Set(items.map((i) => i.kind))]
  const on = (iso: string) => items.filter((i) => i.date === iso).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
  const title = mode === 'month' ? format(anchor, 'MMMM yyyy') : `${format(start, 'd MMM')} to ${format(addDays(start, 6), 'd MMM yyyy')}`
  const agenda = days.filter((d) => (mode === 'week' || isSameMonth(d, anchor)) && on(toISO(d)).length)

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label={`Previous ${mode}`} onClick={() => move(-1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon-sm" aria-label={`Next ${mode}`} onClick={() => move(1)}><ChevronRight /></Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>Today</Button>
          <h2 aria-live="polite" className="ml-2 text-base font-semibold">{title}</h2>
        </div>
        <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {kinds.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-full', STYLE[k].dot)} />{STYLE[k].label}</li>)}
        </ul>
      </div>
      <div className="hidden border-t sm:block">
        <div className="text-muted-foreground grid grid-cols-7 border-b text-[13px]">
          {days.slice(0, 7).map((d) => <span key={d.toISOString()} className="px-2.5 py-2">{format(d, 'EEE')}</span>)}
        </div>
        <div className="bg-border grid grid-cols-7 gap-px">
          {days.map((d) => {
            const iso = toISO(d)
            const list = on(iso)
            const limit = mode === 'month' ? 3 : 12
            const dim = mode === 'month' && !isSameMonth(d, anchor)
            return (
              <div key={iso} className={cn('group min-w-0 p-1.5', dim ? 'bg-background' : 'bg-card', mode === 'month' ? 'min-h-28' : 'min-h-96')}>
                <div className="mb-1 flex items-center justify-between">
                  <span className={cn('flex size-6 items-center justify-center rounded-full text-[13px] tabular-nums', iso === today() ? 'bg-navy font-semibold text-white' : dim ? 'text-muted-foreground' : 'font-medium')}>{format(d, 'd')}</span>
                  {onAdd && !dim && <button type="button" aria-label={`Add date on ${format(d, 'd MMMM')}`} onClick={() => onAdd(iso)} className="text-primary focus-visible:ring-ring rounded-sm px-1 text-xs font-medium opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2">Add</button>}
                </div>
                <div className="grid gap-1">
                  {list.slice(0, limit).map((i) => (
                    <Link key={i.id} to={i.to} title={i.title} className={cn('focus-visible:ring-ring block rounded-sm px-1.5 py-0.5 text-xs outline-none transition-colors focus-visible:ring-2', mode === 'month' ? 'truncate' : 'py-1 leading-snug', STYLE[i.kind].chip)}>
                      {mode === 'week' && i.time && <span className="block opacity-80">{fmtTime(i.time)}</span>}
                      {i.title}
                    </Link>
                  ))}
                  {list.length > limit && <span className="text-muted-foreground px-1.5 text-xs">{list.length - limit} more</span>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="divide-y border-t sm:hidden">
        {agenda.length ? agenda.map((d) => (
          <li key={d.toISOString()} className="flex gap-4 px-5 py-3">
            <span className="w-10 shrink-0 text-center"><span className="block text-lg font-semibold">{format(d, 'd')}</span><span className="text-muted-foreground text-xs">{format(d, 'EEE')}</span></span>
            <span className="grid min-w-0 flex-1 content-center gap-1">{on(toISO(d)).map((i) => <Link key={i.id} to={i.to} className={cn('truncate rounded-sm px-2 py-1 text-[13px]', STYLE[i.kind].chip)}>{i.title}</Link>)}</span>
          </li>
        )) : <li className="text-muted-foreground px-5 py-8 text-center">Nothing planned for this {mode}.</li>}
      </ul>
    </div>
  )
}
