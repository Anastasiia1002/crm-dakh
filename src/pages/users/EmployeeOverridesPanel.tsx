import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  getEmployeeOverrides,
  resetEmployeeOverrides,
  updateEmployeeOverrides,
  type EmployeeOverrideView,
} from '@/api/employee-overrides'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { MobileCard } from '@/components/ui/mobile-list'
import { QueryErrorState } from '@/components/ui/page-status'
import { LoadingState } from '@/components/ui/states'
import { ApiError } from '@/lib/api-error'
import {
  EMPLOYEE_OVERRIDE_NOTE,
  choicesFromView,
  effectivePermissionKeys,
  exceptionCount,
  inheritedForSelection,
  overridePayload,
  type OverrideChoice,
} from '@/lib/employee-overrides'
import { errorMessage } from '@/lib/errors'
import { userRoleLabel } from '@/lib/labels'
import { mapBackendRole, mapFrontendRole } from '@/lib/roles'
import type { UserRole } from '@/types'
import { useRoleAccess } from './RoleAccessPanel'

const CHOICES: { value: OverrideChoice; label: string }[] = [
  { value: 'inherit', label: 'За роллю' },
  { value: 'allow', label: 'Дозволити' },
  { value: 'deny', label: 'Заборонити' },
]

export function EmployeeOverridesPanel({
  adminUserId,
  employeeName,
  selectedRole,
  open,
}: {
  adminUserId: string
  employeeName: string
  selectedRole: UserRole
  open: boolean
}) {
  const queryClient = useQueryClient()
  const access = useQuery({
    queryKey: ['employee-overrides', adminUserId],
    queryFn: ({ signal }) => getEmployeeOverrides(adminUserId, signal),
    enabled: open,
    retry: false,
  })
  const roles = useRoleAccess(open)
  const [choices, setChoices] = useState<Record<string, OverrideChoice> | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const signature = access.data ? overrideSignature(access.data) : ''

  useEffect(() => {
    if (!access.data) return
    setChoices(choicesFromView(access.data.areas, access.data.overrides))
  }, [signature, access.data])

  const save = useMutation({
    mutationFn: () => updateEmployeeOverrides(adminUserId, overridePayload(choices ?? {}).overrides),
    onSuccess: async (next) => {
      queryClient.setQueryData(['employee-overrides', adminUserId], next)
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      toast.success('Індивідуальні доступи збережено. Зміна діятиме з наступного запиту.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const reset = useMutation({
    mutationFn: () => resetEmployeeOverrides(adminUserId),
    onSuccess: async (next) => {
      queryClient.setQueryData(['employee-overrides', adminUserId], next)
      setConfirmReset(false)
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      toast.success('Індивідуальні доступи скинуто до доступів ролі.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  if (access.error instanceof ApiError && access.error.status === 404) return null
  if (access.isLoading && !access.data) return <LoadingState />
  if (access.error || !access.data || !choices) {
    return <QueryErrorState error={access.error} onRetry={() => void access.refetch()} />
  }

  const savedRole = mapBackendRole(access.data.role)
  const selectedBackend = mapFrontendRole(selectedRole)
  const inherited = inheritedForSelection({
    savedRole: access.data.role,
    savedPermissions: access.data.rolePermissions,
    selectedRole: selectedBackend,
    roles: roles.data?.roles,
  })
  const effective = effectivePermissionKeys(inherited.permissions, choices)
  const exceptions = exceptionCount(choices)
  const roleChanged = selectedRole !== savedRole

  return (
    <section className="mt-6 space-y-4 border-t border-border pt-5" aria-labelledby="employee-overrides-title">
      <h2 id="employee-overrides-title" className="font-serif text-xl font-medium">
        Індивідуальні доступи
      </h2>
      <p className="text-sm text-muted-foreground">{EMPLOYEE_OVERRIDE_NOTE}</p>
      <p className="text-sm">
        Працівник: {employeeName}. Роль: {userRoleLabel[selectedRole]}.
      </p>
      {roleChanged ? (
        <p className="text-sm text-muted-foreground">
          {inherited.followsSelection
            ? `Зміна ролі не прибирає індивідуальні винятки. Успадковані доступи показано для вибраної ролі «${userRoleLabel[selectedRole]}». Явні дозволи й заборони цього працівника зберігаються.`
            : 'Індивідуальні винятки зберігаються під час зміни ролі. Успадковані доступи вибраної ролі з’являться, коли список ролей буде доступний. Зараз показано призначену роль.'}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Призначена роль: {access.data.roleLabel}.</p>
      )}
      <p className="text-sm">
        Індивідуальних винятків: {exceptions}. Результат у кожному рядку — ефективний доступ цього працівника.
      </p>
      {access.data.protected ? (
        <p className="text-sm">Доступи власника не змінюються.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {access.data.areas.map((area) => (
            <fieldset key={area.id} className="min-w-0 space-y-2 rounded-md border border-border p-3">
              <legend className="px-1 text-sm font-medium">{area.label}</legend>
              <ul className="divide-y divide-border overflow-x-hidden rounded-md border border-border bg-surface">
                {area.permissions.map((permission) => {
                  const choice = choices[permission.key] ?? 'inherit'
                  const roleAllows = inherited.permissions.includes(permission.key)
                  const allowed = effective.has(permission.key)
                  return (
                    <MobileCard key={permission.key}>
                      <fieldset className="min-w-0 space-y-1">
                        <legend className="text-sm font-medium break-words">
                          {area.label}: {permission.label}
                        </legend>
                        <p className="text-sm text-muted-foreground">{roleAllows ? 'Роль дозволяє' : 'Роль не дає'}</p>
                        <p className="text-sm">{allowed ? 'Є доступ' : 'Немає доступу'}</p>
                        {choice !== 'inherit' ? <p className="text-sm">Індивідуальний виняток</p> : null}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {CHOICES.map((option) => (
                            <label
                              key={option.value}
                              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-2 text-sm has-[:checked]:border-primary"
                            >
                              <input
                                type="radio"
                                name={`employee-override-${adminUserId}-${permission.key}`}
                                value={option.value}
                                checked={choice === option.value}
                                disabled={save.isPending || reset.isPending}
                                onChange={() =>
                                  setChoices((current) => ({ ...(current ?? {}), [permission.key]: option.value }))
                                }
                              />
                              {option.label}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    </MobileCard>
                  )
                })}
              </ul>
            </fieldset>
          ))}
        </div>
      )}
      {access.data.protected ? null : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={save.isPending || reset.isPending} loading={save.isPending} onClick={() => save.mutate()}>
            Зберегти
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending || reset.isPending}
            onClick={() => setConfirmReset(true)}
          >
            Скинути до доступів ролі
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirmReset}
        title="Скинути індивідуальні доступи?"
        description="Усі індивідуальні винятки цього працівника буде прибрано. Далі діятимуть доступи ролі. Доступи ролі та інших працівників не зміняться."
        confirmLabel="Скинути до доступів ролі"
        destructive
        pending={reset.isPending}
        onOpenChange={setConfirmReset}
        onConfirm={() => reset.mutate()}
      />
    </section>
  )
}

function overrideSignature(access: EmployeeOverrideView): string {
  const keys = access.areas.flatMap((area) => area.permissions.map((permission) => permission.key)).join(',')
  const overrides = access.overrides.map((item) => `${item.permission}=${item.state}`).join(',')
  return `${access.role}|${keys}|${overrides}`
}
