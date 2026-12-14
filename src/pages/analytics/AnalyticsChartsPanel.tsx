import type { ReactNode } from 'react'
import { ApiError } from '@/lib/api-error'
import type { AnalyticsCharts } from '@/lib/analytics-charts'
import { formatCount, formatDateShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LoadingState } from '@/components/ui/states'
import { QueryErrorState } from '@/components/ui/page-status'

const BASIS = {
  created: 'За датою створення (Київ)',
  stay: 'За датами проживання, виїзд не входить',
} as const

export function AnalyticsChartsPanel({
  charts,
  isLoading,
  error,
  createdBy,
  onCreatedBy,
  onRetry,
}: {
  charts: AnalyticsCharts | undefined
  isLoading: boolean
  error: unknown
  createdBy: string
  onCreatedBy: (value: string) => void
  onRetry: () => void
}) {
  if (error instanceof ApiError && error.status === 404) return null
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h2 className="font-serif text-xl font-medium">Графіки</h2>
          <p className="text-sm text-muted-foreground">Кожен графік підписаний: створення бронювання чи ночі проживання. Вартість бронювання тут не показана як дохід.</p>
        </div>
        <label className="grid min-w-0 gap-1 text-sm sm:w-64">
          <span className="text-muted-foreground">Автор бронювання</span>
          <Select value={createdBy || 'all'} onValueChange={(value) => onCreatedBy(value === 'all' ? '' : value)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Усі автори" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Усі автори</SelectItem>
              {(charts?.authors ?? []).map((author) => (
                <SelectItem key={author.id} value={author.id}>
                  {author.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>
      {isLoading && !charts ? <LoadingState /> : null}
      {error && !(error instanceof ApiError && error.status === 404) ? <QueryErrorState error={error} onRetry={onRetry} /> : null}
      {charts ? <ChartsBody charts={charts} /> : null}
    </section>
  )
}

function ChartsBody({ charts }: { charts: AnalyticsCharts }) {
  const maxCreated = Math.max(1, ...charts.creationTrend.points.map((point) => point.bookings))
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ChartFrame title="Створення бронювань" basis={BASIS.created} hint={charts.definitions.creation}>
        {charts.breakdown.totals.bookings === 0 ? (
          <EmptyCopy>Немає бронювань, створених у цьому періоді.</EmptyCopy>
        ) : (
          <LineChart points={charts.creationTrend.points} max={maxCreated} />
        )}
      </ChartFrame>
      <ChartFrame title="Хто створив" basis={BASIS.created} hint={charts.definitions.creators}>
        <BarList rows={charts.creators.rows.map((row) => ({ key: row.id, label: row.label, value: row.bookings, percent: row.percent }))} empty="Немає створених бронювань." />
      </ChartFrame>
      <ChartFrame title="Зайнятість" basis={BASIS.stay} hint={charts.occupancy.scope === 'author' ? charts.definitions.authorOccupancy : charts.definitions.occupancy}>
        <p className="text-sm text-muted-foreground">{charts.occupancy.scopeNote}</p>
        {charts.occupancy.empty ? (
          <EmptyCopy>Немає продаваних ночей у цьому періоді. Відсоток зайнятості не рахується.</EmptyCopy>
        ) : (
          <OccupancyChart days={charts.occupancy.days} totals={charts.occupancy.totals} scope={charts.occupancy.scope} />
        )}
      </ChartFrame>
      <ChartFrame title="Ночі за одиницями" basis={BASIS.stay} hint={charts.definitions.unitNights}>
        <BarList
          rows={charts.unitNights.rows.map((row) => ({ key: row.roomId, label: `${row.label} · ${row.roomTypeName}`, value: row.nights, percent: row.percent }))}
          empty="Немає заброньованих ночей у періоді."
        />
      </ChartFrame>
      <ChartFrame title="Канал створення" basis={BASIS.created} hint={charts.definitions.sources}>
        <SourceDonut rows={charts.sources.rows} />
      </ChartFrame>
      <div className="lg:col-span-2">
        <ChartFrame title="Розбивка" basis="Кількість бронювань і ночі одиниць окремо" hint="Частки рахуються всередині своєї колонки. Бронювання на кілька одиниць входить у кількість один раз.">
          <BreakdownTable charts={charts} />
        </ChartFrame>
      </div>
    </div>
  )
}

function ChartFrame({ title, basis, hint, children }: { title: string; basis: string; hint: string; children: ReactNode }) {
  return (
    <article className="min-w-0 space-y-3 rounded-md border border-border bg-surface p-4">
      <div className="space-y-1">
        <h3 className="font-medium">{title}</h3>
        <p className="text-xs text-muted-foreground">{basis}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </article>
  )
}

function LineChart({ points, max }: { points: { date: string; bookings: number }[]; max: number }) {
  const width = 320
  const height = 140
  const step = points.length > 1 ? width / (points.length - 1) : width
  const coords = points.map((point, index) => {
    const x = points.length > 1 ? index * step : width / 2
    const y = height - (point.bookings / max) * (height - 16) - 8
    return { ...point, x, y }
  })
  const line = coords.map((point) => `${point.x},${point.y}`).join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height + 28}`} role="img" aria-label="Лінія створення бронювань" className="h-auto w-full">
      <polyline fill="none" stroke="var(--primary)" strokeWidth="2" points={line} />
      {coords.map((point) => (
        <g key={point.date}>
          <circle cx={point.x} cy={point.y} r="3" fill="var(--accent)">
            <title>{`${formatDateShort(point.date)}: ${formatCount(point.bookings)}`}</title>
          </circle>
        </g>
      ))}
    </svg>
  )
}

function OccupancyChart({
  days,
  totals,
  scope,
}: {
  days: AnalyticsCharts['occupancy']['days']
  totals: AnalyticsCharts['occupancy']['totals']
  scope: AnalyticsCharts['occupancy']['scope']
}) {
  const max = Math.max(1, ...days.map((day) => day.sellableNights))
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Зайнято {formatCount(totals.occupiedNights)}
        {totals.freeNights === null ? '' : ` · вільно ${formatCount(totals.freeNights)}`}
        {` · продавано ${formatCount(totals.sellableNights)}`}
        {totals.percent ? (scope === 'author' ? ` · ${totals.percent}% фонду зайнято бронюваннями автора` : ` · ${totals.percent}%`) : ''}
      </p>
      <div className="flex h-28 items-end gap-1 overflow-x-auto">
        {days.map((day) => (
          <div key={day.date} className="flex min-w-3 flex-1 flex-col justify-end" title={`${formatDateShort(day.date)}: зайнято ${day.occupiedNights} з ${day.sellableNights}`}>
            <div className="flex h-24 items-end">
              <div className="w-full rounded-sm bg-primary" style={{ height: `${(day.occupiedNights / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="max-h-48 overflow-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Зайняті й вільні ночі одиниць по днях</caption>
          <thead>
            <tr className="text-muted-foreground">
              <th className="py-1 pr-2 font-medium">Дата</th>
              <th className="py-1 pr-2 font-medium">Зайнято</th>
              <th className="py-1 pr-2 font-medium">Вільно</th>
              <th className="py-1 font-medium">%</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <td className="py-1 pr-2">{formatDateShort(day.date)}</td>
                <td className="py-1 pr-2 tabular-nums">{formatCount(day.occupiedNights)}</td>
                <td className="py-1 pr-2 tabular-nums">{day.freeNights === null ? '—' : formatCount(day.freeNights)}</td>
                <td className="py-1 tabular-nums">{day.percent === null ? '—' : `${day.percent}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function BarList({ rows, empty }: { rows: { key: string; label: string; value: number; percent: string }[]; empty: string }) {
  if (rows.every((row) => row.value === 0)) return <EmptyCopy>{empty}</EmptyCopy>
  return (
    <ul className="space-y-2">
      {rows.filter((row) => row.value > 0).map((row) => (
        <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
          <span className="break-words">{row.label}</span>
          <span className="tabular-nums text-muted-foreground">{formatCount(row.value)} · {row.percent}%</span>
          <span className="col-span-2 h-2 overflow-hidden rounded-sm bg-surface-muted">
            <span className="block h-full bg-primary" style={{ width: `${row.percent}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function SourceDonut({ rows }: { rows: AnalyticsCharts['sources']['rows'] }) {
  const total = rows.reduce((sum, row) => sum + row.bookings, 0)
  if (total === 0) return <EmptyCopy>Немає створених бронювань для каналів.</EmptyCopy>
  const colors = ['var(--primary)', 'var(--accent)', 'var(--success)', 'var(--muted)', 'var(--ring)']
  let cursor = 0
  const radius = 36
  const circumference = 2 * Math.PI * radius
  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0" role="img" aria-label="Частки каналів створення">
        {rows.map((row, index) => {
          const length = (row.bookings / total) * circumference
          const dash = `${length} ${circumference - length}`
          const offset = circumference - cursor
          cursor += length
          return <circle key={row.source} cx="50" cy="50" r={radius} fill="none" stroke={colors[index % colors.length]} strokeWidth="12" strokeDasharray={dash} strokeDashoffset={offset} transform="rotate(-90 50 50)"><title>{`${row.label}: ${row.bookings}`}</title></circle>
        })}
      </svg>
      <ul className="min-w-0 space-y-1 text-sm">
        {rows.map((row, index) => (
          <li key={row.source} className="flex items-start gap-2">
            <span className="mt-1 size-2 shrink-0 rounded-full" style={{ background: colors[index % colors.length] }} aria-hidden />
            <span className="break-words">{row.label}: {formatCount(row.bookings)} · {row.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BreakdownTable({ charts }: { charts: AnalyticsCharts }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[20rem] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Показник</th>
            <th className="py-2 pr-3 font-medium">Бронювання</th>
            <th className="py-2 pr-3 font-medium">Частка</th>
            <th className="py-2 pr-3 font-medium">Ночі одиниць</th>
            <th className="py-2 font-medium">Частка ночей</th>
          </tr>
        </thead>
        <tbody>
          {charts.breakdown.rows.map((row, index) => (
            <tr key={`${row.group}-${row.label}-${index}`} className="border-b border-border/70">
              <td className="max-w-[12rem] py-2 pr-3 break-words">{row.label}</td>
              <td className="py-2 pr-3 tabular-nums">{cell(row.bookings)}</td>
              <td className="py-2 pr-3 tabular-nums">{row.bookingPercent ? `${row.bookingPercent}%` : '—'}</td>
              <td className="py-2 pr-3 tabular-nums">{cell(row.unitNights)}</td>
              <td className="py-2 tabular-nums">{row.unitNightPercent ? `${row.unitNightPercent}%` : '—'}</td>
            </tr>
          ))}
          <tr>
            <td className="py-2 pr-3 font-medium">Разом</td>
            <td className="py-2 pr-3 font-medium tabular-nums">{formatCount(charts.breakdown.totals.bookings)}</td>
            <td className="py-2 pr-3">{charts.breakdown.totals.bookings === 0 ? '—' : '100%'}</td>
            <td className="py-2 pr-3 font-medium tabular-nums">{formatCount(charts.breakdown.totals.unitNights)}</td>
            <td className="py-2">{charts.breakdown.totals.unitNights === 0 ? '—' : '100%'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function cell(value: number | null) {
  return value === null ? '—' : formatCount(value)
}

export function ShareBars({ rows, empty }: { rows: { key: string; label: string; value: number }[]; empty: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return (
    <BarList
      rows={rows.map((row) => ({ ...row, percent: total > 0 ? ((row.value / total) * 100).toFixed(0) : '0' }))}
      empty={empty}
    />
  )
}

export function MonthTrend({ points }: { points: { month: string; count: number; averageOverall: string | null }[] }) {
  if (points.length === 0) return <EmptyCopy>За місяцями даних немає.</EmptyCopy>
  const max = Math.max(1, ...points.map((point) => point.count))
  const width = 320
  const height = 140
  const step = points.length > 1 ? width / (points.length - 1) : width
  const coords = points.map((point, index) => {
    const x = points.length > 1 ? index * step : width / 2
    const y = height - (point.count / max) * (height - 16) - 8
    return { ...point, x, y }
  })
  const line = coords.map((point) => `${point.x},${point.y}`).join(' ')
  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height + 8}`} role="img" aria-label="Кількість відгуків за місяцями" className="h-auto w-full">
        {points.length > 1 ? <polyline fill="none" stroke="var(--primary)" strokeWidth="2" points={line} /> : null}
        {coords.map((point) => (
          <g key={point.month}>
            <circle cx={point.x} cy={point.y} r="3" fill="var(--accent)">
              <title>{`${point.month}: ${formatCount(point.count)}${point.averageOverall ? `, середня ${point.averageOverall}` : ''}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <ul className="space-y-1 text-sm">
        {points.map((point) => (
          <li key={point.month} className="flex justify-between gap-3">
            <span>{point.month}</span>
            <span className="tabular-nums text-muted-foreground">
              {formatCount(point.count)}
              {point.averageOverall ? ` · ${point.averageOverall}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function EmptyCopy({ children }: { children: ReactNode }) {
  return <p className={cn('text-sm text-muted-foreground')}>{children}</p>
}
