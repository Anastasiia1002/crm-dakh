import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  getEmployeeOverrides,
  resetEmployeeOverrides,
  type EmployeeOverrideView,
} from '@/api/employee-overrides'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { QueryErrorState } from '@/components/ui/page-status'
import { LoadingState } from '@/components/ui/states'
import { ApiError } from '@/lib/api-error'
import {
  EMPLOYEE_OVERRIDE_NOTE,
  choicesFromView,
  effectivePermissionKeys,
  exceptionCount,
  inheritedForSelection,
  type OverrideChoice,
} from '@/lib/employee-overrides'
import { errorMessage } from '@/lib/errors'
import { hasPermission, isNonDelegablePermission, type Permission } from '@/lib/permissions'
import { userRoleLabel } from '@/lib/labels'
import { mapBackendRole, mapFrontendRole } from '@/lib/roles'
import { useAuth } from '@/hooks/useAuth'
import type { UserRole } from '@/types'
import { useRoleAccess } from './RoleAccessPanel'

const CHOICES: { value: OverrideChoice; label: string }[] = [
  { value: 'inherit', label: 'За роллю' },
  { value: 'allow', label: 'Дозволити' },
  { value: 'deny', label: 'Заборонити' },
]

export function EmployeeOverridesPanel({
  adminUserId,
  selectedRole,
  open,
  choices,
  onChoicesChange,
}: {
  adminUserId: string
  selectedRole: UserRole
  open: boolean
  choices?: Record<string, OverrideChoice> | null
  onChoicesChange?: (next: Record<string, OverrideChoice>) => void
}) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const access = useQuery({
    queryKey: ['employee-overrides', adminUserId],
    queryFn: ({ signal }) => getEmployeeOverrides(adminUserId, signal),
    enabled: open,
    retry: false,
  })
  const roles = useRoleAccess(open)
  const [internalChoices, setInternalChoices] = useState<Record<string, OverrideChoice> | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [query, setQuery] = useState('')
  const [exceptionsOnly, setExceptionsOnly] = useState(false)
  const [openAreas, setOpenAreas] = useState<Record<string, boolean>>({})
  const signature = access.data ? overrideSignature(access.data) : ''
  const controlled = Boolean(onChoicesChange)
  const currentChoices = controlled ? choices : internalChoices

  useEffect(() => {
    if (!access.data) return
    const next = choicesFromView(access.data.areas, access.data.overrides)
    if (controlled) {
      if (!choices) onChoicesChange?.(next)
      return
    }
    setInternalChoices(next)
  }, [signature, access.data, controlled, choices, onChoicesChange])

  const reset = useMutation({
    mutationFn: () => resetEmployeeOverrides(adminUserId),
    onSuccess: async (next) => {
      queryClient.setQueryData(['employee-overrides', adminUserId], next)
      const restored = choicesFromView(next.areas, next.overrides)
      if (controlled) onChoicesChange?.(restored)
      else setInternalChoices(restored)
      setConfirmReset(false)
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      toast.success('Індивідуальні доступи скинуто до доступів ролі.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const savedRole = access.data ? mapBackendRole(access.data.role) : selectedRole
  const selectedBackend = mapFrontendRole(selectedRole)
  const inherited = access.data
    ? inheritedForSelection({
        savedRole: access.data.role,
        savedPermissions: access.data.rolePermissions,
        selectedRole: selectedBackend,
        roles: roles.data?.roles,
      })
    : { permissions: [] as string[], followsSelection: false }
  const effective = currentChoices ? effectivePermissionKeys(inherited.permissions, currentChoices) : new Set<string>()
  const exceptions = currentChoices ? exceptionCount(currentChoices) : 0
  const roleChanged = selectedRole !== savedRole
  const savedExceptions = access.data ? access.data.overrides.length : 0

  const visibleAreas = useMemo(() => {
    if (!access.data || !currentChoices) return []
    const needle = query.trim().toLowerCase()
    return access.data.areas
      .map((area) => ({
        ...area,
        permissions: area.permissions.filter((permission) => {
          const choice = currentChoices[permission.key] ?? 'inherit'
          if (exceptionsOnly && choice === 'inherit') return false
          if (!needle) return true
          return `${area.label} ${permission.label}`.toLowerCase().includes(needle)
        }),
      }))
      .filter((area) => area.permissions.length > 0)
  }, [access.data, currentChoices, exceptionsOnly, query])

  if (access.error instanceof ApiError && access.error.status === 404) return null
  if (access.isLoading && !access.data) return <LoadingState />
  if (access.error || !access.data || !currentChoices) {
    return <QueryErrorState error={access.error} onRetry={() => void access.refetch()} />
  }

  function setChoice(key: string, value: OverrideChoice) {
    const next = { ...(currentChoices ?? {}), [key]: value }
    if (controlled) onChoicesChange?.(next)
    else setInternalChoices(next)
  }

  function canAllow(key: string, current: OverrideChoice) {
    if (isNonDelegablePermission(key)) return current === 'allow'
    if (current === 'allow') return true
    if (adminUserId === user?.id) return false
    return hasPermission(user, key as Permission)
  }

  function requestReset() {
    if (savedExceptions === 0) {
      const restored = Object.fromEntries(Object.keys(currentChoices ?? {}).map((key) => [key, 'inherit' as const]))
      if (controlled) onChoicesChange?.(restored)
      else setInternalChoices(restored)
      return
    }
    setConfirmReset(true)
  }

  return (
    <section className="space-y-4" aria-labelledby="employee-overrides-title">
      <h2 id="employee-overrides-title" className="font-serif text-xl font-medium">
        Індивідуальні доступи
      </h2>
      <p className="text-sm text-muted-foreground">{EMPLOYEE_OVERRIDE_NOTE}</p>
      {roleChanged ? (
        <p className="text-sm text-muted-foreground">
          {inherited.followsSelection
            ? `Зміна ролі не прибирає індивідуальні винятки. Успадковані доступи показано для вибраної ролі «${userRoleLabel[selectedRole]}». Явні дозволи й заборони цього працівника зберігаються.`
            : 'Індивідуальні винятки зберігаються під час зміни ролі. Успадковані доступи вибраної ролі з’являться, коли список ролей буде доступний. Зараз показано призначену роль.'}
        </p>
      ) : null}
      <p className="text-sm">
        Індивідуальних винятків: {exceptions}. Результат у кожному рядку — ефективний доступ цього працівника.
      </p>
      {access.data.protected ? (
        <p className="text-sm">Доступи власника не змінюються.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="block space-y-1.5">
              <span className="block text-[11px] tracking-[0.12em] text-muted uppercase">Пошук доступу</span>
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Модуль або дія" />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={exceptionsOnly}
                onChange={(event) => setExceptionsOnly(event.target.checked)}
              />
              Показати лише індивідуальні винятки
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setOpenAreas(Object.fromEntries(access.data.areas.map((area) => [area.id, true])))}>
              Розгорнути всі
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpenAreas(Object.fromEntries(access.data.areas.map((area) => [area.id, false])))}>
              Згорнути всі
            </Button>
          </div>
          <div className="space-y-3">
            {visibleAreas.map((area) => {
              const expanded = openAreas[area.id] ?? false
              const granted = area.permissions.filter((permission) => effective.has(permission.key)).length
              const areaExceptions = area.permissions.filter((permission) => (currentChoices[permission.key] ?? 'inherit') !== 'inherit').length
              return (
                <details
                  key={area.id}
                  className="rounded-md border border-border bg-surface"
                  open={expanded}
                  onToggle={(event) => {
                    const nextOpen = event.currentTarget.open
                    setOpenAreas((current) => ({ ...current, [area.id]: nextOpen }))
                  }}
                >
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-medium">
                    <span>{area.label}</span>
                    <span className="text-muted-foreground">
                      {granted} з {area.permissions.length} доступів
                      {areaExceptions > 0 ? ` · ${areaExceptions} винятк.` : ''}
                    </span>
                  </summary>
                  <ul className="divide-y divide-border border-t border-border">
                    {area.permissions.map((permission) => {
                      const choice = currentChoices[permission.key] ?? 'inherit'
                      const roleAllows = inherited.permissions.includes(permission.key)
                      const allowed = effective.has(permission.key)
                      return (
                        <li key={permission.key} className="space-y-2 px-3 py-3">
                          <fieldset className="min-w-0 space-y-2">
                            <legend className="text-sm font-medium break-words">
                              {area.label}: {permission.label}
                            </legend>
                            <p className="text-sm text-muted-foreground">{roleAllows ? 'Роль дозволяє' : 'Роль не дає'}</p>
                            <p className="text-sm">{choice === 'inherit' ? 'Успадковано від ролі' : 'Індивідуальний виняток'}</p>
                            <p className="text-sm">{allowed ? 'Є доступ' : 'Немає доступу'}</p>
                            {isNonDelegablePermission(permission.key) ? (
                              <p className="text-sm text-muted-foreground">Синхронізацію Choice не можна делегувати іншому працівнику.</p>
                            ) : null}
                            <div className="flex flex-wrap gap-2 pt-1">
                              {CHOICES.map((option) => {
                                const blockedAllow = option.value === 'allow' && !canAllow(permission.key, choice)
                                return (
                                  <label
                                    key={option.value}
                                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-2 text-sm has-[:checked]:border-primary"
                                  >
                                    <input
                                      type="radio"
                                      name={`employee-override-${adminUserId}-${permission.key}`}
                                      value={option.value}
                                      checked={choice === option.value}
                                      disabled={reset.isPending || blockedAllow}
                                      onChange={() => setChoice(permission.key, option.value)}
                                    />
                                    {option.label}
                                  </label>
                                )
                              })}
                            </div>
                          </fieldset>
                        </li>
                      )
                    })}
                  </ul>
                </details>
              )
            })}
          </div>
        </>
      )}
      {access.data.protected ? null : (
        <Button
          type="button"
          variant="outline"
          disabled={reset.isPending || (savedExceptions === 0 && exceptions === 0)}
          onClick={requestReset}
        >
          Скинути до прав ролі
        </Button>
      )}
      <ConfirmDialog
        open={confirmReset}
        title="Скинути індивідуальні доступи?"
        description="Усі індивідуальні винятки цього працівника буде прибрано. Далі діятимуть доступи ролі. Доступи ролі та інших працівників не зміняться."
        confirmLabel="Скинути до прав ролі"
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
