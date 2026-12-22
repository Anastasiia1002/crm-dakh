import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { requestPasswordReset } from '@/api/password-reset'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/lib/api-error'
import { errorMessage } from '@/lib/errors'
import { AuthLayout } from '@/layouts/AuthLayout'

const schema = z.object({
  email: z.string().min(1, 'Вкажіть електронну пошту').email('Вкажіть коректну електронну пошту'),
})

type FormValues = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const submitting = useRef(false)
  const [success, setSuccess] = useState<string | null>(null)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  return (
    <AuthLayout>
      <div className="mb-8 lg:hidden">
        <Logo variant="dark" className="w-52" />
        <p className="mt-3 text-sm text-muted-foreground">Адмінпанель</p>
      </div>
      <h1 className="font-serif text-[2.15rem] font-medium">Відновлення пароля</h1>
      <p className="mt-2 text-sm text-muted-foreground">Вкажіть електронну пошту, щоб отримати інструкції.</p>
      {success ? (
        <div className="mt-8 space-y-4">
          <p className="text-sm text-muted-foreground">{success}</p>
          <Button asChild variant="outline" className="w-full">
            <Link to="/login">Повернутися до входу</Link>
          </Button>
        </div>
      ) : (
        <form
          className="mt-8 space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            if (submitting.current) return
            submitting.current = true
            try {
              const result = await requestPasswordReset(values.email)
              setSuccess(result.message)
            } catch (error) {
              form.setError('root', { message: recoveryErrorMessage(error) })
            } finally {
              submitting.current = false
            }
          })}
        >
          <Field label="Електронна пошта" htmlFor="forgot-email" error={form.formState.errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="username"
              aria-invalid={form.formState.errors.email ? true : undefined}
              {...form.register('email')}
            />
          </Field>
          {form.formState.errors.root ? (
            <p className="text-sm text-destructive" role="alert">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Надіслати інструкції
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/login">Повернутися до входу</Link>
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}

function recoveryErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 429) {
    const wait = error.retryAfterSeconds
    return wait
      ? `Забагато спроб відновлення пароля. Спробуйте через ${wait} с.`
      : 'Забагато спроб відновлення пароля. Спробуйте пізніше.'
  }
  if (error instanceof ApiError && error.status === 400) {
    return error.message || 'Перевірте електронну пошту'
  }
  return errorMessage(error)
}
