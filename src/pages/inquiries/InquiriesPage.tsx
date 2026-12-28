import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { AccessDenied } from '@/components/ui/access-denied'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { PageSkeleton, QueryErrorState } from '@/components/ui/page-status'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/states'
import {
  MobileCard,
  MobileCardBadges,
  MobileCardDetail,
  MobileCardDetails,
  MobileCardHeader,
  MobileList,
} from '@/components/ui/mobile-list'
import { useAuth } from '@/hooks/useAuth'
import { useInquiries } from '@/hooks/useInquiries'
import { availabilityNote, type InquiryStatus } from '@/lib/inquiries'
import { inquirySourceLabel, inquiryStatusLabel } from '@/lib/labels'
import { hasPermission } from '@/lib/permissions'

const PAGE_SIZE = 20

function statusFilter(value: string | null): InquiryStatus | undefined {
  return value === 'OPEN' || value === 'CLOSED' ? value : undefined
}

export function InquiriesPage() {
  const { user } = useAuth()
  const canRead = hasPermission(user, 'bookings.read')
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const status = statusFilter(searchParams.get('status'))
  const query = useInquiries({ page, limit: PAGE_SIZE, status }, canRead)

  function setStatus(next: InquiryStatus | undefined) {
    const params = new URLSearchParams(searchParams)
    if (next) params.set('status', next)
    else params.delete('status')
    params.delete('page')
    setSearchParams(params)
  }

  if (!canRead) {
    return <AccessDenied detail="Запити доступні співробітникам із правом переглядати бронювання." />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Запити"
        description="Запити з Instagram. Це не підтверджені бронювання, і вони не входять в аналітику бронювань."
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Фільтр статусу запитів">
        <FilterButton active={!status} onClick={() => setStatus(undefined)}>
          Усі
        </FilterButton>
        <FilterButton active={status === 'OPEN'} onClick={() => setStatus('OPEN')}>
          Відкриті
        </FilterButton>
        <FilterButton active={status === 'CLOSED'} onClick={() => setStatus('CLOSED')}>
          Закриті
        </FilterButton>
      </div>
      {query.isLoading && !query.data ? <PageSkeleton label="Завантажуємо запити…" /> : null}
      {query.isFetching && query.data ? <p className="text-xs text-muted-foreground">Оновлення списку…</p> : null}
      {query.isError ? (
        <QueryErrorState error={query.error} title="Не вдалося завантажити запити." onRetry={() => void query.refetch()} />
      ) : null}
      {query.data && query.data.items.length === 0 ? <EmptyState>Запитів поки немає.</EmptyState> : null}
      {query.data && query.data.items.length > 0 ? (
        <>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Гість</TableHead>
                  <TableHead>Номер</TableHead>
                  <TableHead>Дати</TableHead>
                  <TableHead>Джерело</TableHead>
                  <TableHead>Статус</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((inquiry) => (
                  <TableRow key={inquiry.id}>
                    <TableCell>
                      <Link className="font-medium underline-offset-4 hover:underline" to={`/admin/inquiries/${inquiry.id}`}>
                        {inquiry.guest.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{availabilityNote(inquiry.requestedUnitAvailable)}</div>
                    </TableCell>
                    <TableCell>{inquiry.unitName ?? 'Не обрано'}</TableCell>
                    <TableCell>
                      {inquiry.checkin} — {inquiry.checkout}
                    </TableCell>
                    <TableCell>{inquirySourceLabel[inquiry.source]}</TableCell>
                    <TableCell>
                      <Badge tone={inquiry.status === 'OPEN' ? 'pending' : 'neutral'}>{inquiryStatusLabel[inquiry.status]}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <MobileList>
            {query.data.items.map((inquiry) => (
              <MobileCard key={inquiry.id}>
                <MobileCardHeader
                  title={
                    <Link className="underline-offset-4 hover:underline" to={`/admin/inquiries/${inquiry.id}`}>
                      {inquiry.guest.name}
                    </Link>
                  }
                />
                <MobileCardBadges>
                  <Badge tone={inquiry.status === 'OPEN' ? 'pending' : 'neutral'}>{inquiryStatusLabel[inquiry.status]}</Badge>
                </MobileCardBadges>
                <MobileCardDetails>
                  <MobileCardDetail label="Номер">{inquiry.unitName ?? 'Не обрано'}</MobileCardDetail>
                  <MobileCardDetail label="Дати">
                    {inquiry.checkin} — {inquiry.checkout}
                  </MobileCardDetail>
                  <MobileCardDetail label="Джерело">{inquirySourceLabel[inquiry.source]}</MobileCardDetail>
                  <MobileCardDetail label="Наявність">{availabilityNote(inquiry.requestedUnitAvailable)}</MobileCardDetail>
                </MobileCardDetails>
              </MobileCard>
            ))}
          </MobileList>
        </>
      ) : null}
      {query.data ? (
        <Pagination
          page={query.data.pagination.page}
          pageSize={query.data.pagination.pageSize}
          total={query.data.pagination.total}
          onPageChange={(next) => {
            const params = new URLSearchParams(searchParams)
            params.set('page', String(next))
            setSearchParams(params)
          }}
        />
      ) : null}
    </div>
  )
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`min-h-11 rounded-md border px-3 text-sm ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
