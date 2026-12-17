import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useChoiceIdentities, useResolveChoiceIdentity } from '@/hooks/useChoiceIdentities'
import { useGuestList } from '@/hooks/useGuestDirectory'
import { guestPib } from '@/lib/admin-guests'
import { identityActionError, identityCanCreate, identityReasonLabel, type ChoiceIdentity } from '@/lib/choice-identities'
import { hasPermission } from '@/lib/permissions'

export function IdentityReviewPanel() {
  const { user } = useAuth()
  const canResolve = hasPermission(user, 'reviews.moderate')
  const [status, setStatus] = useState<'UNRESOLVED' | 'CONFLICT' | undefined>(undefined)
  const [page, setPage] = useState(1)
  const identities = useChoiceIdentities({ status, page })
  const resolve = useResolveChoiceIdentity()
  const [pending, setPending] = useState<{ identity: ChoiceIdentity; guestId?: string; guestName?: string } | null>(null)
  const [search, setSearch] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const matches = useGuestList({ page: 1, limit: 5, search }, { enabled: search.trim().length > 1 })

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['Усі', undefined],
            ['Невизначені', 'UNRESOLVED'],
            ['Конфлікти', 'CONFLICT'],
          ] as const
        ).map(([label, value]) => (
          <Button
            key={label}
            type="button"
            size="sm"
            variant={status === value ? 'default' : 'outline'}
            onClick={() => {
              setStatus(value)
              setPage(1)
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Тут лише особи ChoiceQR, яких система не пов’язала автоматично. Пов’язання і створення клієнта потрібно підтвердити.
      </p>
      {identities.isLoading ? <LoadingState /> : null}
      {identities.isError ? (
        <div className="space-y-3">
          <p className="text-sm">Не вдалося завантажити список.</p>
          <Button size="sm" variant="outline" onClick={() => void identities.refetch()}>
            Спробувати ще раз
          </Button>
        </div>
      ) : null}
      {identities.data && identities.data.total === 0 ? <EmptyState>Немає осіб, які потребують перевірки.</EmptyState> : null}
      {identities.data && identities.data.items.length > 0 ? (
        <ul className="space-y-3">
          {identities.data.items.map((identity) => (
            <li key={identity.id} className="rounded-md border border-border bg-surface p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">{identity.displayName?.trim() || 'Без імені'}</p>
                  <p className="text-sm text-muted-foreground">{identityReasonLabel(identity.reason)}</p>
                  <p className="text-sm break-all">{[identity.email, identity.phone].filter(Boolean).join(' · ') || 'Контакт не вказано'}</p>
                  <p className="text-[11px] tracking-[0.12em] text-muted uppercase">ChoiceQR</p>
                </div>
                {canResolve ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setActiveId(activeId === identity.id ? null : identity.id)}>
                      Пов’язати з клієнтом
                    </Button>
                    {identityCanCreate(identity) ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setPending({ identity })}
                      >
                        Створити клієнта
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {canResolve && activeId === identity.id ? (
                <div className="mt-4 space-y-2 border-t border-border pt-4">
                  <label className="block space-y-1.5">
                    <span className="block text-[11px] tracking-[0.12em] text-muted uppercase">Пошук клієнта</span>
                    <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Імʼя, телефон або email" />
                  </label>
                  {matches.data?.items.map((guest) => (
                    <button
                      key={guest.id}
                      type="button"
                      className="block w-full rounded-md px-2 py-2 text-left text-sm hover:bg-primary/5"
                      onClick={() => setPending({ identity, guestId: guest.id, guestName: guestPib(guest.firstName, guest.lastName) })}
                    >
                      {guestPib(guest.firstName, guest.lastName)}
                    </button>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {identities.data && identities.data.totalPages > 1 ? (
        <Pagination page={identities.data.page} pageSize={identities.data.pageSize} total={identities.data.total} onPageChange={setPage} />
      ) : null}
      <ConfirmDialog
        open={pending !== null}
        title={pending?.guestId ? 'Пов’язати особу ChoiceQR' : 'Створити клієнта'}
        description={
          pending?.guestId
            ? `Особу «${pending.identity.displayName?.trim() || 'без імені'}» буде пов’язано з клієнтом ${pending.guestName}. Існуючі профілі не об’єднуються.`
            : `Буде створено нового клієнта з імені «${pending?.identity.displayName?.trim() || 'без імені'}» і пов’язано цю особу ChoiceQR. Прізвище не додається, якщо його немає.`
        }
        confirmLabel={pending?.guestId ? 'Пов’язати' : 'Створити і пов’язати'}
        pending={resolve.isPending}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        onConfirm={() => {
          if (!pending) return
          void resolve.mutateAsync({ externalCustomerId: pending.identity.externalCustomerId, guestId: pending.guestId }).then(
            () => {
              toast.success(pending.guestId ? 'Особу пов’язано' : 'Клієнта створено')
              setPending(null)
              setActiveId(null)
            },
            (error: unknown) => toast.error(identityActionError(error)),
          )
        }}
      />
    </section>
  )
}
