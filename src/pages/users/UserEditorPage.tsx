import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { getAdminUser } from '@/api/users'
import { getEmployeeOverrides, updateEmployeeOverrides } from '@/api/employee-overrides'
import { AccessDenied } from '@/components/ui/access-denied'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PageHeader } from '@/components/ui/page-header'
import { QueryErrorState } from '@/components/ui/page-status'
import { LoadingState } from '@/components/ui/states'
import { useAuth } from '@/hooks/useAuth'
import { useUpdateAdminUser } from '@/hooks/useHotel'
import { ApiError } from '@/lib/api-error'
import { choicesFromView, exceptionCount, overridePayload, type OverrideChoice } from '@/lib/employee-overrides'
import { userRoleLabel } from '@/lib/labels'
import {
  canChangeAdminRoleOrActive,
  canDeactivateUsers,
  canManageAdminAccount,
  canUpdateAdminUsers,
} from '@/lib/roles'
import { applyUserFieldErrors, userErrorMessage } from '@/lib/user-admin-errors'
import { usersListPath } from '@/lib/users-list-query'
import type { UserRole } from '@/types'
import { EmployeeOverridesPanel } from './EmployeeOverridesPanel'

const ALL_ROLES = ['owner', 'admin', 'manager', 'receptionist'] as const

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Вкажіть імʼя').max(100, 'Імʼя задовге'),
  lastName: z.string().trim().min(1, 'Вкажіть прізвище').max(100, 'Прізвище задовге'),
  email: z.string().trim().email('Вкажіть коректну електронну пошту').max(320, 'Електронна пошта задовга'),
  role: z.enum(ALL_ROLES),
  active: z.enum(['yes', 'no']),
})

export function UserEditorPage() {
  const { userId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const update = useUpdateAdminUser()
  const listPath = usersListPath(searchParams)
  const details = useQuery({
    queryKey: ['admin-user', userId],
    queryFn: () => getAdminUser(userId),
    enabled: Boolean(userId),
    retry: false,
  })
  const overrides = useQuery({
    queryKey: ['employee-overrides', userId],
    queryFn: ({ signal }) => getEmployeeOverrides(userId, signal),
    enabled: Boolean(userId) && canChangeAdminRoleOrActive(user),
    retry: false,
  })
  const [choices, setChoices] = useState<Record<string, OverrideChoice> | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmRole, setConfirmRole] = useState(false)
  const item = details.data
  const canManage = item ? canManageAdminAccount(user, item) : false
  const canEditProfile = Boolean(item && canUpdateAdminUsers(user) && canManage)
  const canManageRole = canChangeAdminRoleOrActive(user)
  const canToggleActive = Boolean(item && canDeactivateUsers(user) && canManage)
  const isSelf = Boolean(user && item && item.id === user.id)
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      role: 'receptionist',
      active: 'yes',
    },
  })

  useEffect(() => {
    if (!item) return
    form.reset({
      firstName: item.firstName,
      lastName: item.lastName,
      email: item.email,
      role: item.role,
      active: item.active === false ? 'no' : 'yes',
    })
  }, [form, item?.id, item?.updatedAt, item?.firstName, item?.lastName, item?.email, item?.role, item?.active])

  const savedChoices = overrides.data ? choicesFromView(overrides.data.areas, overrides.data.overrides) : null
  const selectedRole = form.watch('role') || item?.role || 'receptionist'
  const selectedActive = form.watch('active') || (item?.active === false ? 'no' : 'yes')
  const profileDirty = form.formState.isDirty
  const overridesDirty = Boolean(choices && savedChoices && JSON.stringify(choices) !== JSON.stringify(savedChoices))
  const dirty = profileDirty || overridesDirty
  const blocker = useBlocker(dirty && !saving)

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  const initials = useMemo(() => {
    if (!item) return ''
    return `${item.firstName.trim().charAt(0)}${item.lastName.trim().charAt(0)}`.toUpperCase() || '•'
  }, [item])

  if (!userId) {
    return <AccessDenied detail="Не вказано працівника." />
  }
  if (details.isLoading && !details.data) return <LoadingState />
  if (details.error instanceof ApiError && details.error.status === 404) {
    return (
      <div className="space-y-4">
        <AccessDenied title="Працівника не знайдено" detail="Цей обліковий запис відсутній або вже недоступний." />
        <Button asChild variant="outline">
          <Link to={listPath}>До списку користувачів</Link>
        </Button>
      </div>
    )
  }
  if (details.error instanceof ApiError && details.error.status === 403) {
    return <AccessDenied detail="Редагування цього користувача недоступне для вашої ролі." />
  }
  if (details.error) {
    return <QueryErrorState error={details.error} onRetry={() => void details.refetch()} />
  }
  if (!item) return <LoadingState />
  if (!canManage) {
    return <AccessDenied detail="Редагування цього користувача недоступне для вашої ролі." />
  }

  async function saveAll(values: z.infer<typeof profileSchema>) {
    if (!item) return
    if (!canManage || (!canEditProfile && !canManageRole && !canToggleActive)) {
      toast.error('Недостатньо прав для цієї дії')
      return
    }
    const patch: {
      firstName?: string
      lastName?: string
      email?: string
      role?: UserRole
      active?: boolean
    } = {}
    if (canEditProfile && values.firstName !== item.firstName) patch.firstName = values.firstName
    if (canEditProfile && values.lastName !== item.lastName) patch.lastName = values.lastName
    if (canEditProfile && values.email.trim().toLowerCase() !== item.email) patch.email = values.email
    if (canManageRole && values.role !== item.role) patch.role = values.role
    if (canToggleActive && !isSelf) {
      const nextActive = values.active === 'yes'
      if (nextActive !== item.active) patch.active = nextActive
    }

    setSaving(true)
    let profileSaved = Object.keys(patch).length === 0
    let overridesSaved = !overridesDirty
    try {
      if (!profileSaved) {
        await update.mutateAsync({ id: item.id, input: patch })
        profileSaved = true
        await queryClient.invalidateQueries({ queryKey: ['admin-user', item.id] })
        await queryClient.invalidateQueries({ queryKey: ['session'] })
      }
      if (overridesDirty && choices && canManageRole) {
        const next = await updateEmployeeOverrides(item.id, overridePayload(choices).overrides)
        queryClient.setQueryData(['employee-overrides', item.id], next)
        setChoices(choicesFromView(next.areas, next.overrides))
        overridesSaved = true
        await queryClient.invalidateQueries({ queryKey: ['session'] })
      }
      if (profileSaved && overridesSaved) {
        form.reset(values)
        toast.success('Збережено')
        return
      }
    } catch (error) {
      await details.refetch()
      if (canManageRole) {
        setChoices(null)
        await overrides.refetch()
      }
      if (profileSaved && !overridesSaved) {
        toast.error('Основну інформацію збережено, але індивідуальні доступи не оновлено. Перевірте права і спробуйте ще раз.')
      } else if (!profileSaved && overridesSaved) {
        toast.error('Індивідуальні доступи збережено, але основну інформацію не оновлено.')
      } else {
        toast.error(userErrorMessage(error))
      }
      applyUserFieldErrors(error, (field, message) => {
        if (field in values) form.setError(field as keyof typeof values, { message })
      })
    } finally {
      setSaving(false)
      setConfirmRole(false)
    }
  }

  return (
    <div className="space-y-6 pb-44 [scroll-padding-bottom:11rem]">
      <nav aria-label="Навігація сторінкою" className="text-sm text-muted-foreground">
        <Link className="text-primary underline-offset-4 hover:underline" to={listPath}>
          Користувачі
        </Link>
        <span aria-hidden="true"> / </span>
        <span>Редагування</span>
      </nav>
      <PageHeader
        title={`${item.firstName} ${item.lastName}`.trim()}
        description={item.email}
        actions={
          <Button asChild variant="outline">
            <Link to={listPath}>Назад до списку</Link>
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 font-medium text-primary" aria-hidden="true">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{userRoleLabel[item.role]}</p>
          <p className="sr-only">{`${item.firstName} ${item.lastName}`.trim()}</p>
        </div>
        <Badge tone={item.active ? 'success' : 'neutral'}>{item.active ? 'Активний' : 'Вимкнений'}</Badge>
      </div>

      <form
        id="user-editor-form"
        className="space-y-8"
        onSubmit={form.handleSubmit((values) => {
          if (canManageRole && values.role !== item.role) {
            setConfirmRole(true)
            return
          }
          void saveAll(values)
        })}
      >
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-medium">Основна інформація</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Ім’я" htmlFor="user-first-name" error={form.formState.errors.firstName?.message}>
              <Input id="user-first-name" disabled={!canEditProfile} {...form.register('firstName')} />
            </Field>
            <Field label="Прізвище" htmlFor="user-last-name" error={form.formState.errors.lastName?.message}>
              <Input id="user-last-name" disabled={!canEditProfile} {...form.register('lastName')} />
            </Field>
            <Field label="Електронна пошта" htmlFor="user-email" error={form.formState.errors.email?.message}>
              <Input id="user-email" type="email" autoComplete="off" disabled={!canEditProfile} {...form.register('email')} />
            </Field>
            <Field label="Роль" htmlFor="user-role">
              <Select
                value={selectedRole}
                onValueChange={(value: UserRole) => form.setValue('role', value, { shouldDirty: true })}
                disabled={!canManageRole}
              >
                <SelectTrigger id="user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {userRoleLabel[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Статус" htmlFor="user-status">
              <Select
                value={selectedActive}
                onValueChange={(value: 'yes' | 'no') => form.setValue('active', value, { shouldDirty: true })}
                disabled={!canToggleActive || isSelf}
              >
                <SelectTrigger id="user-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Активний</SelectItem>
                  <SelectItem value="no">Вимкнений</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </section>

        {canManageRole ? (
          <EmployeeOverridesPanel
            adminUserId={item.id}
            employeeName={`${item.firstName} ${item.lastName}`}
            selectedRole={selectedRole}
            open
            choices={choices}
            onChoicesChange={setChoices}
          />
        ) : null}
      </form>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {dirty ? 'Є незбережені зміни.' : 'Змін немає.'}
            {choices ? ` Індивідуальних винятків: ${exceptionCount(choices)}.` : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => navigate(listPath)}>
              Скасувати
            </Button>
            <Button type="submit" form="user-editor-form" disabled={!dirty || saving} loading={saving}>
              Зберегти
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRole}
        title="Змінити роль працівника?"
        description="Індивідуальні винятки цього працівника збережуться. Успадковані доступи після збереження відповідатимуть новій ролі."
        confirmLabel="Зберегти зі зміною ролі"
        pending={saving}
        onOpenChange={setConfirmRole}
        onConfirm={() => {
          void form.handleSubmit((values) => saveAll(values))()
        }}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Залишити сторінку?"
        description="Незбережені зміни буде втрачено."
        confirmLabel="Залишити без збереження"
        destructive
        onOpenChange={(open) => {
          if (!open) blocker.reset?.()
        }}
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  )
}
