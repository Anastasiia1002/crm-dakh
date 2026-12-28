import { format } from 'date-fns'
import { uk } from 'date-fns/locale'
import { Info } from 'lucide-react'
import { memo, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { chessboardStickyLabel, COTTAGE_KIND_GROUP_LABEL, ROOM_KIND_GROUP_LABEL } from '@/lib/accommodation-labels'
import { chessboardCell } from '@/lib/chessboard-colors'
import {
  chessboardBarCaption,
  chessboardCompactStickyLabel,
  chessboardMetrics,
  chessboardTapAllowed,
  CHESSBOARD_DESKTOP_ROW_PX,
  CHESSBOARD_MOBILE_SECTION_PX,
} from '@/lib/chessboard-layout'
import { calendarDayOfMonth, calendarWeekday, todayIso } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ChessboardAdminBar, ChessboardModel, ChessboardRoomRow } from '@/types'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const ROW_MIN = CHESSBOARD_DESKTOP_ROW_PX

const WEEKDAY_LABELS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'] as const

function offsetIndex(dates: string[], start: string) {
  if (dates.length === 0) return 0
  if (start <= dates[0]) return 0
  const index = dates.findIndex((date) => date >= start)
  return index === -1 ? dates.length : index
}

function endIndex(dates: string[], endExclusive: string) {
  const index = dates.findIndex((date) => date >= endExclusive)
  return index === -1 ? dates.length : index
}

function indexBars<T extends { roomId: string; startDate: string; endDate: string }>(bars: T[], dates: string[]) {
  const byRoom = new Map<string, Array<{ start: number; span: number; bar: T }>>()
  for (const bar of bars) {
    const start = offsetIndex(dates, bar.startDate)
    const end = endIndex(dates, bar.endDate)
    const span = end - start
    if (span <= 0 || start >= dates.length) continue
    const list = byRoom.get(bar.roomId)
    const item = { start, span, bar }
    if (list) list.push(item)
    else byRoom.set(bar.roomId, [item])
  }
  return byRoom
}

function localDateLabel(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  return format(new Date(year, month - 1, day), 'd MMM', { locale: uk })
}

function kindSectionLabel(kind: ChessboardModel['groups'][number]['kind']) {
  if (kind === 'COTTAGE') return COTTAGE_KIND_GROUP_LABEL
  return ROOM_KIND_GROUP_LABEL
}

const GRID_PAN = 'chessboard-pan'

function useTapGuard(scrollerRef: RefObject<HTMLDivElement | null>) {
  const origin = useRef<{ x: number; y: number } | null>(null)
  const panned = useRef(false)

  useLayoutEffect(() => {
    const markPanned = () => {
      panned.current = true
    }
    const node = scrollerRef.current
    node?.addEventListener('scroll', markPanned, { passive: true })
    window.addEventListener('scroll', markPanned, { passive: true })
    return () => {
      node?.removeEventListener('scroll', markPanned)
      window.removeEventListener('scroll', markPanned)
    }
  }, [scrollerRef])

  function detachWindow() {
    window.removeEventListener('pointermove', onWindowMove)
    window.removeEventListener('pointerup', onWindowEnd)
    window.removeEventListener('pointercancel', onWindowCancel)
  }

  function onWindowMove(event: PointerEvent) {
    if (!origin.current || panned.current) return
    if (!chessboardTapAllowed({ origin: origin.current, point: { x: event.clientX, y: event.clientY }, panned: false })) {
      panned.current = true
    }
  }

  function onWindowEnd() {
    detachWindow()
  }

  function onWindowCancel() {
    panned.current = true
    origin.current = null
    detachWindow()
  }

  return {
    onPointerDown: (event: ReactPointerEvent) => {
      origin.current = { x: event.clientX, y: event.clientY }
      panned.current = false
      window.addEventListener('pointermove', onWindowMove, { passive: true })
      window.addEventListener('pointerup', onWindowEnd, { passive: true })
      window.addEventListener('pointercancel', onWindowCancel)
    },
    onPointerCancel: () => {
      panned.current = true
      origin.current = null
      detachWindow()
    },
    isTap: (event: { clientX: number; clientY: number }) =>
      chessboardTapAllowed({
        origin: origin.current,
        point: { x: event.clientX, y: event.clientY },
        panned: panned.current,
      }),
  }
}

function ChessboardView({
  model,
  onBooking,
  onEmpty,
  onAdminBar,
  selected,
  emptyMode = 'book',
  compact = false,
}: {
  model: ChessboardModel
  onBooking: (bookingId: string) => void
  onEmpty: (roomId: string, date: string) => void
  onAdminBar?: (bar: ChessboardAdminBar) => void
  selected?: { roomId: string; startDate: string; endDate: string } | null
  emptyMode?: 'book' | 'select' | 'browse'
  compact?: boolean
}) {
  const today = todayIso()
  const { dates, groups } = model
  const bookingBarsByRoom = useMemo(() => indexBars(model.bookingBars, dates), [dates, model.bookingBars])
  const adminBarsByRoom = useMemo(() => indexBars(model.adminBars, dates), [dates, model.adminBars])
  const scrollerRef = useRef<HTMLDivElement>(null)
  const compactDatesRef = useRef<HTMLDivElement>(null)
  const [availableWidth, setAvailableWidth] = useState(compact ? 358 : 960)
  const [moreDates, setMoreDates] = useState(false)
  const [roomDetails, setRoomDetails] = useState<ChessboardRoomRow | null>(null)
  const tap = useTapGuard(scrollerRef)
  const metrics = chessboardMetrics({ compact, availableWidth })
  const LABEL_WIDTH = metrics.labelWidth
  const CELL = metrics.cellWidth
  const sectionHeight = compact ? CHESSBOARD_MOBILE_SECTION_PX : undefined
  const width = dates.length * CELL

  useLayoutEffect(() => {
    const node = scrollerRef.current
    if (!node) return
    const sync = () => {
      setAvailableWidth(node.clientWidth)
      setMoreDates(node.scrollWidth - node.clientWidth - node.scrollLeft > 4)
      if (compactDatesRef.current) compactDatesRef.current.scrollLeft = node.scrollLeft
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(node)
    node.addEventListener('scroll', sync, { passive: true })
    return () => {
      observer.disconnect()
      node.removeEventListener('scroll', sync)
    }
  }, [dates.length, LABEL_WIDTH, CELL])

  const dateHeader = (
    <div className={cn('flex bg-surface', !compact && 'sticky top-0 z-20')}>
      <div
        className="sticky left-0 z-30 shrink-0 border-r border-b border-border bg-surface"
        style={{ width: LABEL_WIDTH }}
      />
      <div className="flex" style={{ width }}>
        {dates.map((date) => {
          const day = calendarWeekday(date)
          const weekend = day === 0 || day === 6
          return (
            <div
              key={date}
              className={cn(
                'shrink-0 border-b border-l border-border px-1 py-2 text-center',
                date === today && 'bg-surface-muted',
                weekend && date !== today && 'bg-secondary/70',
              )}
              style={{ width: CELL }}
              title={localDateLabel(date)}
            >
              <div className="text-[10px] tracking-[0.12em] text-muted uppercase">
                {WEEKDAY_LABELS[day]}
              </div>
              <div className={cn('leading-none', compact ? 'text-sm font-medium' : 'font-serif text-lg')}>
                {calendarDayOfMonth(date)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className={cn('relative', !compact && 'min-h-0 flex-1')}>
      {compact ? (
        <div
          data-chessboard-dates=""
          className="sticky z-20 overflow-hidden rounded-t-md border border-b-0 border-border bg-surface"
          style={{ top: 'calc(var(--admin-header-offset) + var(--calendar-compact-controls-height))' }}
        >
          <div ref={compactDatesRef} className="overflow-hidden">
            <div className="min-w-max">{dateHeader}</div>
          </div>
        </div>
      ) : null}
      <div
        ref={scrollerRef}
        className={cn(
          'scroll-thin border border-border bg-surface',
          GRID_PAN,
          compact ? 'overflow-x-auto overscroll-x-contain rounded-b-md' : 'h-full overflow-auto overscroll-contain rounded-md',
        )}
      >
        <div className="min-w-max">
          {compact ? null : dateHeader}

          {groups.map((group) => (
            <div key={group.kind}>
              <div className="flex border-b border-border bg-surface-muted" style={{ width: LABEL_WIDTH + width, height: sectionHeight }}>
                <div
                  className={cn(
                    'sticky left-0 z-20 shrink-0 flex items-center border-r border-border bg-surface-muted text-[11px] font-medium tracking-[0.14em] text-foreground uppercase',
                    compact ? 'px-2' : 'px-3 py-2',
                  )}
                  style={{ width: LABEL_WIDTH, height: sectionHeight }}
                >
                  {kindSectionLabel(group.kind)}
                </div>
                <div className="shrink-0" style={{ width }} aria-hidden />
              </div>
              {group.rooms.map((room) => {
                const stayBars = bookingBarsByRoom.get(room.roomId) ?? []
                const adminBars = adminBarsByRoom.get(room.roomId) ?? []

                const sticky = compact
                  ? chessboardCompactStickyLabel({
                      displayTitle: room.displayTitle,
                      displayCode: room.displayCode,
                    })
                  : (() => {
                      const desktop = chessboardStickyLabel({
                        groupTitle: group.displayName,
                        displayTitle: room.displayTitle,
                        displayCode: room.displayCode,
                      })
                      return { primary: desktop.title, secondary: desktop.subtitle, hasStructuredNumber: Boolean(room.displayCode) }
                    })()
                return (
                  <div
                    key={room.roomId}
                    className="flex items-stretch border-b border-border"
                    style={compact ? undefined : { minHeight: ROW_MIN }}
                  >
                    {compact ? (
                      <div
                        className={cn(
                          'relative sticky left-0 z-10 flex min-h-11 shrink-0 items-start overflow-clip border-r border-border bg-surface py-1 pl-2 pr-7',
                          GRID_PAN,
                        )}
                        style={{ width: LABEL_WIDTH }}
                      >
                        <div className="min-w-0 py-0.5">
                          <div
                            className={cn(
                              'text-sm font-medium leading-tight text-foreground',
                              sticky.hasStructuredNumber ? 'truncate' : 'line-clamp-2',
                            )}
                          >
                            {sticky.primary}
                          </div>
                          {sticky.secondary ? (
                            <div className="text-[11px] leading-tight text-muted-foreground line-clamp-1">
                              {sticky.secondary}
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className={cn(
                            'absolute top-0 right-0 flex size-11 items-center justify-center text-muted-foreground',
                            GRID_PAN,
                          )}
                          aria-label="Показати повну назву"
                          onPointerDown={tap.onPointerDown}
                          onPointerCancel={tap.onPointerCancel}
                          onClick={(event) => {
                            if (!tap.isTap(event)) return
                            setRoomDetails(room)
                          }}
                        >
                          <Info className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    ) : (
                      <div
                        className="sticky left-0 z-10 flex shrink-0 items-center border-r border-border bg-surface px-3 py-2"
                        style={{ width: LABEL_WIDTH, minHeight: ROW_MIN }}
                      >
                        <div className="min-w-0">
                          <div className="text-sm leading-snug break-words">{sticky.primary}</div>
                          {sticky.secondary ? (
                            <div className="text-[11px] leading-snug text-muted-foreground break-words">
                              {sticky.secondary}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )}
                    <div
                      className={cn(
                        'relative self-stretch',
                        compact ? 'min-h-11 overflow-clip' : 'overflow-hidden',
                      )}
                      style={{ width, minHeight: compact ? undefined : ROW_MIN }}
                    >
                      <div className="absolute inset-0 flex">
                        {room.nights.map((night) => {
                          const day = calendarWeekday(night.date)
                          const weekend = day === 0 || day === 6
                          const available = night.state === 'AVAILABLE'
                          const highlighted =
                            selected &&
                            selected.roomId === room.roomId &&
                            night.date >= selected.startDate &&
                            night.date < selected.endDate
                          return (
                            <button
                              key={night.date}
                              type="button"
                              aria-disabled={!available || emptyMode === 'browse'}
                              tabIndex={!available || emptyMode === 'browse' ? -1 : undefined}
                              className={cn(
                                'h-full border-l border-border/70',
                                GRID_PAN,
                                available && !highlighted && chessboardCell.free,
                                available && !highlighted && night.date === today && chessboardCell.today,
                                available &&
                                  !highlighted &&
                                  weekend &&
                                  night.date !== today &&
                                  chessboardCell.weekend,
                                (!available || emptyMode === 'browse') && 'cursor-default',
                                night.state === 'OUT_OF_ORDER' && 'bg-status-cancelled/80',
                                night.state === 'INACTIVE' && 'bg-surface-muted/50',
                                highlighted && chessboardCell.selected,
                              )}
                              style={{ width: CELL }}
                              onPointerDown={tap.onPointerDown}
                              onPointerCancel={tap.onPointerCancel}
                              onClick={(event) => {
                                if (!available || emptyMode === 'browse') return
                                if (!tap.isTap(event)) return
                                onEmpty(room.roomId, night.date)
                              }}
                              aria-label={
                                available
                                  ? emptyMode === 'select'
                                    ? `Вибрати ніч, ${room.displayTitle}, ${night.date}`
                                    : emptyMode === 'browse'
                                      ? `Вільна ніч, ${room.displayTitle}, ${night.date}`
                                      : `Нове бронювання, ${room.displayTitle}, ${night.date}`
                                  : `${room.displayTitle}, ${night.date}, ${night.state}`
                              }
                            />
                          )
                        })}
                      </div>

                      {adminBars.map(({ start, span, bar }) => {
                        const clickable = Boolean(bar.blockId && onAdminBar)
                        const barWidth = Math.max(span * CELL - 6, 28)
                        const caption = chessboardBarCaption(bar.label, barWidth)
                        const className = cn(
                          'absolute flex items-center overflow-hidden rounded-sm border px-1.5 text-left text-[11px]',
                          GRID_PAN,
                          compact ? 'inset-y-1' : 'top-1.5 min-h-9',
                          bar.kind === 'MAINTENANCE' &&
                            'border-status-cancelled-mark bg-status-cancelled text-status-cancelled-foreground',
                          bar.kind === 'BLOCKED' &&
                            'border-status-cancelled-mark bg-status-cancelled text-status-cancelled-foreground',
                          bar.kind === 'OUT_OF_ORDER' &&
                            'border-status-cancelled-mark/70 bg-status-cancelled/80 text-status-cancelled-foreground',
                          bar.kind === 'INACTIVE' &&
                            'border-border bg-surface-muted text-muted-foreground',
                          clickable && 'cursor-pointer',
                        )
                        const style = {
                          left: start * CELL + 3,
                          width: barWidth,
                          backgroundImage:
                            bar.kind === 'BLOCKED' || bar.kind === 'MAINTENANCE'
                              ? 'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(138,74,60,0.12) 4px, rgba(138,74,60,0.12) 8px)'
                              : undefined,
                        } as const
                        const title = bar.label
                        if (clickable) {
                          return (
                            <button
                              key={bar.key}
                              type="button"
                              title={title}
                              className={className}
                              style={style}
                              onPointerDown={tap.onPointerDown}
                              onPointerCancel={tap.onPointerCancel}
                              onClick={(event) => {
                                if (!tap.isTap(event)) return
                                onAdminBar?.(bar)
                              }}
                            >
                              <span className="truncate">{caption}</span>
                            </button>
                          )
                        }
                        return (
                          <div key={bar.key} title={title} className={className} style={style}>
                            <span className="truncate">{caption}</span>
                          </div>
                        )
                      })}

                      {stayBars.map(({ start, span, bar }) => {
                        const barWidth = Math.max(span * CELL - 6, 28)
                        const caption = chessboardBarCaption(bar.label, barWidth)
                        return (
                          <button
                            key={`${bar.bookingId}:${bar.roomId}:${bar.startDate}`}
                            type="button"
                            className={cn(
                              'absolute flex items-center overflow-hidden rounded-sm border px-1.5 text-left text-[12px]',
                              GRID_PAN,
                              compact ? 'inset-y-1' : 'top-1.5 min-h-9',
                              bar.status === 'CHECKED_IN' &&
                                'border-status-checked-in-mark bg-status-checked-in text-status-checked-in-foreground',
                              bar.status === 'CONFIRMED' &&
                                'border-status-confirmed-mark bg-status-confirmed text-status-confirmed-foreground',
                              bar.status === 'PENDING' &&
                                'border-status-pending-mark bg-status-pending text-status-pending-foreground',
                              (bar.status === 'UNKNOWN' || bar.metadataMissing) &&
                                bar.status !== 'PENDING' &&
                                bar.status !== 'CONFIRMED' &&
                                bar.status !== 'CHECKED_IN' &&
                                'border-dashed border-foreground/40 bg-status-confirmed text-status-confirmed-foreground',
                            )}
                            style={{ left: start * CELL + 3, width: barWidth }}
                            onPointerDown={tap.onPointerDown}
                            onPointerCancel={tap.onPointerCancel}
                            onClick={(event) => {
                              if (!tap.isTap(event)) return
                              onBooking(bar.bookingId)
                            }}
                            title={
                              bar.metadataMissing
                                ? 'Зайнято (деталі бронювання не завантажено)'
                                : bar.label
                            }
                          >
                            <span className="truncate">{caption}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {moreDates ? (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-30 w-4 rounded-r-md bg-gradient-to-l from-surface/40 to-transparent"
          aria-hidden
        />
      ) : null}
      {moreDates ? <p className="sr-only">Є ще дати праворуч. Проведіть горизонтально.</p> : null}

      <Dialog open={roomDetails !== null} onOpenChange={(open) => !open && setRoomDetails(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{roomDetails?.displayTitle ?? 'Розміщення'}</DialogTitle>
            <DialogDescription className="sr-only">Деталі розміщення</DialogDescription>
          </DialogHeader>
          {roomDetails?.displayCode ? (
            <p className="text-sm">
              <span className="text-muted-foreground">Номер </span>
              {roomDetails.displayCode}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const Chessboard = memo(ChessboardView)
