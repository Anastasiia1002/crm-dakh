import { useEffect, useMemo, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getRoleAccess, updateRoleAccess, type RoleAccessView } from '@/api/role-access'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { QueryErrorState } from '@/components/ui/page-status'
import { LoadingState } from '@/components/ui/states'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { hasPermission, isNonDelegablePermission, type Permission } from '@/lib/permissions'
import { useAuth } from '@/hooks/useAuth'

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
  onDirtyChange,
}: {
  access: RoleAccessView | undefined
  isLoading: boolean
  error: unknown
  onRetry: () => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [role, setRole] = useState('')
  const selected = access?.roles.find((item) => item.role === role) ?? access?.roles.find((item) => item.editable) ?? access?.roles[0]
  const [draft, setDraft] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [confirmSave, setConfirmSave] = useState(false)
  const [pendingRole, setPendingRole] = useState<string | null>(null)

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
      setConfirmSave(false)
      toast.success('Доступи ролі збережено. Відкриті сесії побачать зміну під час наступного запиту.')
    },
    onError: (saveError) => toast.error(errorMessage(saveError)),
  })

  const saved = selected?.permissions ?? []
  const changedCount = useMemo(() => {
    const before = new Set(saved)
    const after = new Set(draft)
    let count = 0
    for (const key of new Set([...before, ...after])) {
      if (before.has(key) !== after.has(key)) count += 1
    }
    return count
  }, [draft, saved])
  const dirty = changedCount > 0
  const blocker = useBlocker(dirty && !save.isPending)

  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  const visibleAreas = useMemo(() => {
    if (!access) return []
    const needle = query.trim().toLowerCase()
    if (!needle) return access.areas
    return access.areas
      .map((area) => ({
        ...area,
        permissions: area.permissions.filter((permission) => `${area.label} ${permission.label}`.toLowerCase().includes(needle)),
      }))
      .filter((area) => area.permissions.length > 0)
  }, [access, query])

  if (error instanceof ApiError && error.status === 404) return null
  if (isLoading && !access) return <LoadingState />
  if (error) return <QueryErrorState error={error} onRetry={onRetry} />
  if (!access || !selected) return null

  function canToggle(key: string) {
    if (!selected || !selected.editable || save.isPending) return false
    if (isNonDelegablePermission(key)) return draft.includes(key)
    if (draft.includes(key)) return true
    return hasPermission(user, key as Permission)
  }

  function toggle(key: string, checked: boolean) {
    if (checked && isNonDelegablePermission(key)) return
    if (!canToggle(key) && checked) return
    setDraft((current) => (checked ? [...current, key] : current.filter((item) => item !== key)))
  }

  function enableArea(area: { permissions: { key: string }[] }) {
    setDraft((current) => {
      const next = new Set(current)
      for (const permission of area.permissions) {
        if (isNonDelegablePermission(permission.key)) continue
        if (hasPermission(user, permission.key as Permission)) next.add(permission.key)
      }
      return [...next]
    })
  }

  function requestRole(nextRole: string) {
    if (!selected || nextRole === selected.role) return
    if (changedCount > 0) {
      setPendingRole(nextRole)
      return
    }
    setRole(nextRole)
  }

  function cancelChanges() {
    if (!selected) return
    setDraft(selected.permissions)
  }

  const actionColumns = [...new Set(access.areas.flatMap((area) => area.permissions.map((permission) => permission.action)))]

  return (
    <section className="min-w-0 space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">{access.note}</p>
      <div className="flex max-w-full flex-wrap gap-2">
        {access.roles.map((item) => (
          <Button key={item.role} type="button" size="sm" variant={item.role === selected.role ? 'default' : 'outline'} onClick={() => requestRole(item.role)}>
            <span className="whitespace-nowrap">{item.label}</span>
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {selected.label}: {selected.assignedCount} працівників. Зміна діє на всіх із цією роллю.
        {selected.protected ? ' Захищена системна роль. Цей набір не редагується.' : selected.stored ? '' : ' Зараз діють стандартні доступи.'}
      </p>
      <label className="block max-w-md space-y-1.5">
        <span className="block text-[11px] tracking-[0.12em] text-muted uppercase">Пошук доступу</span>
        <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Модуль або дія" />
      </label>
      {changedCount > 0 ? <p className="text-sm">Незбережених змін: {changedCount}.</p> : null}

      <div className="hidden min-w-0 lg:block">
        <div className="space-y-4">
          {visibleAreas.map((area) => (
            <section key={area.id} className="min-w-0 rounded-md border border-border">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
                <h3 className="text-sm font-medium">{area.label}</h3>
                {selected.editable ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => enableArea(area)}
                    >
                      Увімкнути модуль
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const keys = new Set(area.permissions.map((permission) => permission.key))
                        setDraft((current) => current.filter((key) => !keys.has(key)))
                      }}
                    >
                      Вимкнути модуль
                    </Button>
                  </div>
                ) : null}
              </div>
              <div className="max-w-full overflow-x-auto">
              <table className="w-full min-w-0 text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Дія</th>
                    {actionColumns
                      .filter((action) => area.permissions.some((permission) => permission.action === action))
                      .map((action) => (
                        <th key={action} className="px-3 py-2 font-medium">
                          {area.permissions.find((permission) => permission.action === action)?.label}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3 py-3">Доступ</td>
                    {actionColumns
                      .filter((action) => area.permissions.some((permission) => permission.action === action))
                      .map((action) => {
                        const permission = area.permissions.find((item) => item.action === action)
                        if (!permission) {
                          return (
                            <td key={action} className="px-3 py-3 text-muted-foreground">
                              Недоступно
                            </td>
                          )
                        }
                        const checked = selected.protected ? selected.permissions.includes(permission.key) : draft.includes(permission.key)
                        const dirty = saved.includes(permission.key) !== draft.includes(permission.key)
                        return (
                          <td key={action} className="px-3 py-3">
                            <label className="flex min-h-11 items-center gap-2">
                              <Checkbox
                                checked={checked}
                                disabled={selected.protected || !canToggle(permission.key)}
                                onCheckedChange={(value) => toggle(permission.key, value === true)}
                                aria-label={`${area.label}: ${permission.label}`}
                              />
                              <span>{checked ? 'Так' : 'Ні'}</span>
                              {dirty ? <span className="text-muted-foreground">змінено</span> : null}
                              {isNonDelegablePermission(permission.key) ? (
                                <span className="text-muted-foreground">не делегується</span>
                              ) : null}
                            </label>
                          </td>
                        )
                      })}
                  </tr>
                </tbody>
              </table>
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="space-y-3 lg:hidden">
        {visibleAreas.map((area) => (
          <details key={area.id} className="rounded-md border border-border bg-surface" open>
            <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 py-2 text-sm font-medium">{area.label}</summary>
            {selected.editable ? (
              <div className="flex flex-wrap gap-2 border-t border-border px-3 py-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => enableArea(area)}
                >
                  Увімкнути модуль
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const keys = new Set(area.permissions.map((permission) => permission.key))
                    setDraft((current) => current.filter((key) => !keys.has(key)))
                  }}
                >
                  Вимкнути модуль
                </Button>
              </div>
            ) : null}
            <ul className="divide-y divide-border border-t border-border">
              {area.permissions.map((permission) => {
                const checked = selected.protected ? selected.permissions.includes(permission.key) : draft.includes(permission.key)
                const dirty = saved.includes(permission.key) !== draft.includes(permission.key)
                return (
                  <li key={permission.key} className="flex min-h-11 items-start gap-2 px-3 py-2 text-sm">
                    <Checkbox
                      checked={checked}
                      disabled={selected.protected || !canToggle(permission.key)}
                      onCheckedChange={(value) => toggle(permission.key, value === true)}
                      aria-label={`${area.label}: ${permission.label}`}
                    />
                    <span className="break-words">
                      {permission.label}
                      {dirty ? ' · змінено' : ''}
                      {isNonDelegablePermission(permission.key) ? ' · не делегується' : ''}
                    </span>
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </div>

      {selected.editable ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={save.isPending || changedCount === 0} onClick={() => setConfirmSave(true)}>
            Зберегти зміни
          </Button>
          <Button type="button" variant="outline" disabled={save.isPending || changedCount === 0} onClick={cancelChanges}>
            Скасувати зміни
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmSave}
        title="Зберегти доступи ролі?"
        description={`Ці зміни діють на ${selected.assignedCount} працівників із роллю «${selected.label}». Індивідуальні винятки цих працівників зберігаються.`}
        confirmLabel="Зберегти зміни"
        pending={save.isPending}
        onOpenChange={setConfirmSave}
        onConfirm={() => save.mutate()}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Залишити сторінку?"
        description="Незбережені доступи ролі буде втрачено."
        confirmLabel="Залишити без збереження"
        destructive
        onOpenChange={(open) => {
          if (!open) blocker.reset?.()
        }}
        onConfirm={() => blocker.proceed?.()}
      />
      <ConfirmDialog
        open={pendingRole !== null}
        title="Залишити незбережені зміни?"
        description="Незбережені доступи цієї ролі буде скинуто, якщо перейти до іншої ролі."
        confirmLabel="Перейти без збереження"
        destructive
        onOpenChange={(open) => {
          if (!open) setPendingRole(null)
        }}
        onConfirm={() => {
          if (pendingRole) setRole(pendingRole)
          setPendingRole(null)
        }}
      />
    </section>
  )
}
