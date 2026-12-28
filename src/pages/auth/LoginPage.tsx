import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { AuthRestoreState } from '@/components/ui/page-status'
import { useAuth } from '@/hooks/useAuth'
import { errorMessage } from '@/lib/errors'
import { peekReturnPath, sanitizeReturnPath } from '@/lib/session-policy'
import { AuthLayout } from '@/layouts/AuthLayout'

const schema = z.object({
  email: z.string().min(1, 'Вкажіть електронну пошту').email('Вкажіть коректну електронну пошту'),
  password: z.string().min(1, 'Вкажіть пароль'),
})

type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { user, isLoading, canRetryRestore, restoreError, retryRestore, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  if (canRetryRestore) {
    return <AuthRestoreState error={restoreError} onRetry={retryRestore} />
  }

  if (!isLoading && user) return <Navigate to={returnPathAfterLogin(location.state)} replace />

  if (isLoading) {
    return <AuthRestoreState slow={false} />
  }

  return (
    <AuthLayout>
      <div className="mb-8 lg:hidden">
        <Logo variant="dark" className="w-52" />
        <p className="mt-3 text-sm text-muted-foreground">Адмінпанель</p>
      </div>
      <h1 className="font-serif text-[2.15rem] font-medium">Вхід</h1>
      <p className="mt-2 text-sm text-muted-foreground">Для співробітників готелю.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={form.handleSubmit(async (values) => {
          try {
            await login(values.email, values.password)
            navigate(returnPathAfterLogin(location.state))
          } catch (error) {
            form.setError('root', { message: errorMessage(error) })
          }
        })}
      >
        <Field label="Електронна пошта" htmlFor="login-email" error={form.formState.errors.email?.message}>
          <Input id="login-email" type="email" autoComplete="username" {...form.register('email')} />
        </Field>
        <Field label="Пароль" htmlFor="login-password" error={form.formState.errors.password?.message}>
          <Input id="login-password" type="password" autoComplete="current-password" {...form.register('password')} />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Забули пароль?
          </Link>
        </div>
        {form.formState.errors.root ? (
          <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
        ) : null}
        <Button type="submit" className="w-full" loading={form.formState.isSubmitting} disabled={isLoading}>
          Увійти
        </Button>
      </form>
    </AuthLayout>
  )
}

function returnPathAfterLogin(state: unknown) {
  const stored = peekReturnPath(window.sessionStorage)
  if (stored !== '/admin') return stored
  const from = state && typeof state === 'object' && 'from' in state ? (state as { from?: unknown }).from : null
  return sanitizeReturnPath(typeof from === 'string' ? from : null)
}
