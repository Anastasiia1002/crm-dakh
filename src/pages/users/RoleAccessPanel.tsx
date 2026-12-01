import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getRoleAccess, updateRoleAccess, type RoleAccessView } from '@/api/role-access'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { QueryErrorState } from '@/components/ui/page-status'
import { LoadingState } from '@/components/ui/states'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'

export function useRoleAccess(enabled: boolean) {
  return useQuery({
    queryKey: ['role-access'],
    queryFn: ({ signal }) => getRoleAccess(signal),
    enabled,
    retry: false,
  })
}

export function RoleAccessPanel({
  access,
  isLoading,
  error,
  onRetry,
}: {
  access: RoleAccessView | undefined
  isLoading: boolean
  error: unknown
  onRetry: () => void
}) {
  const queryClient = useQueryClient()
  const [role, setRole] = useState('')
  const selected = access?.roles.find((item) => item.role === role) ?? access?.roles.find((item) => item.editable) ?? access?.roles[0]
  const [draft, setDraft] = useState<string[]>([])

  useEffect(() => {
    if (!selected) return
    setRole(selected.role)
    setDraft(selected.permissions)
  }, [selected?.role, selected?.permissions.join('|')])

  const save = useMutation({
    mutationFn: () => updateRoleAccess(selected?.role ?? '', draft),
    onSuccess: async (next) => {
      queryClient.setQueryData(['role-access'], next)
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      toast.success('Доступи ролі збережено. Відкриті сесії побачать зміну під час наступного запиту.')
    },
    onError: (saveError) => toast.error(errorMessage(saveError)),
  })

  if (error instanceof ApiError && error.status === 404) return null
  if (isLoading && !access) return <LoadingState />
  if (error) return <QueryErrorState error={error} onRetry={onRetry} />
  if (!access || !selected) return null

  function toggle(key: string, checked: boolean) {
    setDraft((current) => (checked ? [...current, key] : current.filter((item) => item !== key)))
  }

  return (
    <section className="min-w-0 space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">{access.note}</p>
      <div className="flex max-w-full gap-2 overflow-x-auto">
        {access.roles.map((item) => (
          <Button key={item.role} type="button" size="sm" variant={item.role === selected.role ? 'default' : 'outline'} onClick={() => setRole(item.role)}>
            <span className="whitespace-nowrap">{item.label}</span>
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {selected.label}: {selected.assignedCount} працівників. Зміна діє на всіх із цією роллю.
        {selected.protected ? ' Цей набір захищений і не редагується.' : selected.stored ? '' : ' Зараз діють стандартні доступи.'}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {access.areas.map((area) => (
          <fieldset key={area.id} className="min-w-0 space-y-2 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-medium">{area.label}</legend>
            <ul className="space-y-2">
              {area.permissions.map((permission) => {
                const checked = selected.protected ? selected.permissions.includes(permission.key) : draft.includes(permission.key)
                return (
                  <li key={permission.key} className="flex min-w-0 items-start gap-2 text-sm">
                    <Checkbox
                      checked={checked}
                      disabled={selected.protected || save.isPending}
                      onCheckedChange={(value) => toggle(permission.key, value === true)}
                      aria-label={`${area.label}: ${permission.label}`}
                    />
                    <span className="break-words">{permission.label}</span>
                  </li>
                )
              })}
            </ul>
          </fieldset>
        ))}
      </div>
      {selected.editable ? (
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
          Зберегти
        </Button>
      ) : null}
    </section>
  )
}
