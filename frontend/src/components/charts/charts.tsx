import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface Series {
  key: string
  label: string
  color?: string
}
type Row = Record<string, string | number | undefined>

export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)']
const TICK = { fill: 'var(--muted-foreground)', fontSize: 12 }
const TIP = {
  contentStyle: { background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 13, boxShadow: '0 4px 12px rgb(11 35 65 / 0.08)', padding: '8px 12px' },
  labelStyle: { fontWeight: 600, color: 'var(--foreground)' },
  itemStyle: { color: 'var(--foreground)', padding: 0 },
}
const colorOf = (s: Series, i: number) => s.color ?? CHART_COLORS[i]

export function Legend({ items }: { items: { label: string; color: string; value?: string | number }[] }) {
  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[2px]" style={{ background: i.color }} aria-hidden />
          {i.label}
          {i.value !== undefined && <span className="text-foreground font-semibold tabular-nums">{i.value}</span>}
        </li>
      ))}
    </ul>
  )
}

/** The same numbers as text, for screen readers. The wrapper hides it, because a table ignores the small fixed height of sr-only and would stretch the page. */
function ChartData({ data, x, series, label }: { data: Row[]; x: string; series: Series[]; label: string }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{label}</caption>
        <thead><tr><th>{x}</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
        <tbody>{data.map((r) => <tr key={String(r[x])}><th>{r[x]}</th>{series.map((s) => <td key={s.key}>{r[s.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

interface CartesianProps {
  data: Row[]
  x: string
  series: Series[]
  label: string
  height?: number
  format?: (n: number) => string
}

export function Columns({ data, x, series, label, height = 240, stacked, format }: CartesianProps & { stacked?: boolean }) {
  return (
    <figure className="relative" aria-label={label}>
      {series.length > 1 && <div className="mb-3"><Legend items={series.map((s, i) => ({ label: s.label, color: colorOf(s, i) }))} /></div>}
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height }}>
          <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: -20 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey={x} tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--border)' }} interval={0} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={format} />
            <Tooltip {...TIP} cursor={{ fill: 'var(--muted)', stroke: 'none' }} formatter={(v, n) => [format ? format(Number(v)) : String(v), String(n)]} />
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={colorOf(s, i)} maxBarSize={22} stackId={stacked ? 'a' : undefined} stroke="var(--card)" strokeWidth={stacked ? 1 : 0} radius={!stacked || i === series.length - 1 ? [3, 3, 0, 0] : 0} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartData data={data} x={x} series={series} label={label} />
    </figure>
  )
}

/** Ranked horizontal bars with the value at the tip. */
export function RankedBars({ data, x, series, label, height, format }: CartesianProps) {
  const s = series[0]
  return (
    <figure className="relative" aria-label={label}>
      <div aria-hidden style={{ height: height ?? data.length * 34 + 8 }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: height ?? data.length * 34 + 8 }}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 0 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey={x} tick={{ ...TICK, fill: 'var(--foreground)' }} tickLine={false} axisLine={false} width={150} />
            <Tooltip {...TIP} cursor={{ fill: 'var(--muted)', stroke: 'none' }} formatter={(v) => [format ? format(Number(v)) : String(v), s.label]} />
            <Bar dataKey={s.key} fill={colorOf(s, 0)} maxBarSize={16} radius={[0, 3, 3, 0]} isAnimationActive={false}>
              <LabelList dataKey={s.key} position="right" formatter={(v) => (format ? format(Number(v)) : String(v))} style={{ fill: 'var(--foreground)', fontSize: 12, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartData data={data} x={x} series={series} label={label} />
    </figure>
  )
}

export function TrendLine({ data, x, series, label, height = 220 }: CartesianProps) {
  return (
    <figure className="relative" aria-label={label}>
      {series.length > 1 && <Legend items={series.map((s, i) => ({ label: s.label, color: colorOf(s, i) }))} />}
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height }}>
          <LineChart data={data} margin={{ top: 16, right: 24, bottom: 0, left: -20 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey={x} tick={TICK} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip {...TIP} />
            {series.map((s, i) => (
              <Line key={s.key} dataKey={s.key} name={s.label} stroke={colorOf(s, i)} strokeWidth={2} dot={{ r: 3, fill: colorOf(s, i), stroke: 'var(--card)', strokeWidth: 1.5 }} activeDot={{ r: 5 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartData data={data} x={x} series={series} label={label} />
    </figure>
  )
}

export function Donut({ data, label, center }: { data: { name: string; value: number; color?: string }[]; label: string; center: { value: string | number; label: string } }) {
  const rows = data.map((d, i) => ({ ...d, color: d.color ?? CHART_COLORS[i] }))
  return (
    <figure aria-label={label} className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="relative size-40 shrink-0" aria-hidden>
        <PieChart width={160} height={160}>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={56} outerRadius={76} paddingAngle={2} stroke="none" isAnimationActive={false}>
            {rows.map((r) => <Cell key={r.name} fill={r.color} />)}
          </Pie>
          <Tooltip {...TIP} />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold">{center.value}</span>
          <span className="text-muted-foreground text-xs">{center.label}</span>
        </div>
      </div>
      <ul className="grid min-w-36 flex-1 gap-2">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="size-2.5 rounded-[2px]" style={{ background: r.color }} aria-hidden />
            <span className="text-muted-foreground flex-1">{r.name}</span>
            <span className="font-semibold tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
