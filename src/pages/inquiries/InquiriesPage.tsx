import { Link, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/ui/page-header'
import { Pagination } from '@/components/ui/pagination'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { useInquiries } from '@/hooks/useInquiries'
import { errorMessage } from '@/lib/errors'
import { availabilityNote, type InquiryStatus } from '@/lib/inquiries'
import { inquirySourceLabel, inquiryStatusLabel } from '@/lib/labels'

const PAGE_SIZE = 20

function statusFilter(value: string | null): InquiryStatus | undefined {
  return value === 'OPEN' || value === 'CLOSED' ? value : undefined
}

export function InquiriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const status = statusFilter(searchParams.get('status'))
  const query = useInquiries({ page, limit: PAGE_SIZE, status })

  function setStatus(next: InquiryStatus | undefined) {
    const params = new URLSearchParams(searchParams)
    if (next) params.set('status', next)
    else params.delete('status')
    params.delete('page')
    setSearchParams(params)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Запити"
        description="Запити з Instagram. Це не підтверджені бронювання, і вони не входять в аналітику бронювань."
      />
      <div className="flex gap-2">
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
      {query.isLoading ? <LoadingState /> : null}
      {query.isError ? <p className="text-sm text-destructive">{errorMessage(query.error)}</p> : null}
      {query.data && query.data.items.length === 0 ? <EmptyState>Запитів поки немає.</EmptyState> : null}
      {query.data && query.data.items.length > 0 ? (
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
      className={`min-h-9 rounded-md border px-3 text-sm ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}