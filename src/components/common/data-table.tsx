import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { EmptyState } from '@/components/common/blocks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  sort?: (row: T) => string | number
  align?: 'right'
  className?: string
}
export interface Filter<T> {
  label: string
  options: readonly (string | { value: string; label: string })[]
  match: (row: T, value: string) => boolean
}

interface Props<T> {
  rows: T[]
  columns: Column<T>[]
  search?: (row: T) => string
  searchLabel?: string
  filters?: Filter<T>[]
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  empty?: { title: string; body?: string; action?: ReactNode }
  pageSize?: number
  footer?: ReactNode
}

/** Searchable, filterable, sortable table. On phones each row becomes a stacked record. */
export function DataTable<T extends { id: string }>({ rows, columns, search, searchLabel = 'Search', filters = [], onRowClick, rowActions, empty, pageSize = 10, footer }: Props<T>) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [sort, setSort] = useState<{ index: number; dir: 1 | -1 } | null>(null)
  const [page, setPage] = useState(0)

  const q = query.trim().toLowerCase()
  let visible = rows.filter(
    (r) => (!q || !search || search(r).toLowerCase().includes(q)) && filters.every((f) => !picked[f.label] || picked[f.label] === 'all' || f.match(r, picked[f.label])),
  )
  const sorter = sort && columns[sort.index].sort
  if (sorter) {
    visible = [...visible].sort((a, b) => {
      const x = sorter(a)
      const y = sorter(b)
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.dir
    })
  }
  const pages = Math.max(1, Math.ceil(visible.length / pageSize))
  const at = Math.min(page, pages - 1)
  const slice = visible.slice(at * pageSize, (at + 1) * pageSize)
  const filtered = !!q || Object.values(picked).some((v) => v !== 'all')
  const clear = () => {
    setQuery('')
    setPicked({})
  }

  return (
    <div>
      {(search || filters.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
          {search && (
            <div className="relative w-full sm:w-64">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" aria-hidden />
              <Input aria-label={searchLabel} placeholder={searchLabel} value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} className="h-9 pl-8" />
            </div>
          )}
          {filters.map((f) => (
            <Select key={f.label} value={picked[f.label] ?? 'all'} onValueChange={(v) => (setPicked({ ...picked, [f.label]: v }), setPage(0))}>
              <SelectTrigger aria-label={f.label} className="h-9 max-w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{f.label}: All</SelectItem>
                {f.options.map((o) => {
                  const opt = typeof o === 'string' ? { value: o, label: o } : o
                  return <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                })}
              </SelectContent>
            </Select>
          ))}
          {filtered && <Button variant="ghost" size="sm" onClick={clear}>Clear</Button>}
        </div>
      )}

      {!visible.length ? (
        filtered ? (
          <EmptyState title="No matches" body="Try a different search or clear the filters." icon={Search} action={<Button variant="outline" size="sm" onClick={clear}>Clear filters</Button>} />
        ) : (
          <EmptyState title={empty?.title ?? 'Nothing here yet'} body={empty?.body} action={empty?.action} />
        )
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {columns.map((c, i) => (
                    <TableHead key={c.header} aria-sort={sort?.index === i ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} className={cn('text-muted-foreground h-10 px-3 text-[13px] first:pl-5 last:pr-5 font-medium', c.align === 'right' && 'text-right')}>
                      {c.sort ? (
                        <button type="button" className="hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm outline-none focus-visible:ring-2" onClick={() => setSort(sort?.index === i ? (sort.dir === 1 ? { index: i, dir: -1 } : null) : { index: i, dir: 1 })}>
                          {c.header}
                          {sort?.index === i && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                        </button>
                      ) : c.header}
                    </TableHead>
                  ))}
                  {rowActions && <TableHead className="w-0 px-3 last:pr-5"><span className="sr-only">Actions</span></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice.map((r) => (
                  <TableRow key={r.id} onClick={onRowClick && (() => onRowClick(r))} className={cn(onRowClick && 'cursor-pointer')}>
                    {columns.map((c, i) => (
                      <TableCell key={c.header} className={cn('px-3 py-2.5 first:pl-5 last:pr-5', c.align === 'right' && 'text-right tabular-nums', c.className)}>
                        {i === 0 && onRowClick ? (
                          <button type="button" className="focus-visible:ring-ring max-w-full rounded-sm text-left outline-none focus-visible:ring-2" onClick={(e) => (e.stopPropagation(), onRowClick(r))}>{c.cell(r)}</button>
                        ) : c.cell(r)}
                      </TableCell>
                    ))}
                    {rowActions && <TableCell className="px-3 py-2 text-right last:pr-5" onClick={(e) => e.stopPropagation()}><div className="flex justify-end gap-1">{rowActions(r)}</div></TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y md:hidden">
            {slice.map((r) => (
              <li key={r.id} className="px-5 py-3.5">
                {onRowClick ? <button type="button" className="block w-full text-left" onClick={() => onRowClick(r)}>{columns[0].cell(r)}</button> : columns[0].cell(r)}
                <dl className="mt-2.5 grid gap-1.5">
                  {columns.slice(1).map((c) => (
                    <div key={c.header} className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground shrink-0 text-[13px]">{c.header}</dt>
                      <dd className="min-w-0 text-right break-words">{c.cell(r)}</dd>
                    </div>
                  ))}
                </dl>
                {rowActions && <div className="mt-2 flex flex-wrap justify-end gap-1">{rowActions(r)}</div>}
              </li>
            ))}
          </ul>
        </>
      )}
      {footer}
      {visible.length > pageSize && (
        <div className="text-muted-foreground flex items-center justify-between border-t px-5 py-2.5 text-[13px]">
          <span>{at * pageSize + 1} to {Math.min(visible.length, (at + 1) * pageSize)} of {visible.length}</span>
          <span className="flex gap-1">
            <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}><ChevronLeft /></Button>
            <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}><ChevronRight /></Button>
          </span>
        </div>
      )}
    </div>
  )
}
