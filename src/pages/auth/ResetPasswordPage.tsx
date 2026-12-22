import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import {
  confirmPasswordReset,
  INVALID_RESET_TOKEN_MESSAGE,
  validatePasswordResetToken,
} from '@/api/password-reset'
import { PasswordField } from '@/components/auth/PasswordField'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/errors'
import { formatDateTime } from '@/lib/format'
import { applyResetPagePrivacy, consumeResetTokenFromLocation } from '@/lib/reset-token'
import { AuthLayout } from '@/layouts/AuthLayout'

const schema = z
  .object({
    password: z
      .string()
      .min(10, 'Пароль має містити щонайменше 10 символів')
      .max(128, 'Пароль має містити не більше 128 символів'),
    confirmPassword: z.string().min(1, 'Підтвердіть пароль'),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Паролі не збігаються' })
    }
  })

type FormValues = z.infer<typeof schema>

export function ResetPasswordPage() {
  const submitting = useRef(false)
  const [token, setToken] = useState<string | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [checking, setChecking] = useState(true)
  const [done, setDone] = useState(false)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  useEffect(() => {
    applyResetPagePrivacy()
    const next = consumeResetTokenFromLocation({})
    setToken(next)
    if (!next) {
      setLoadError(INVALID_RESET_TOKEN_MESSAGE)
      setChecking(false)
      return
    }
    void validatePasswordResetToken(next)
      .then((result) => {
        setExpiresAt(result.expiresAt)
        setLoadError(null)
      })
      .catch((error) => {
        setLoadError(errorMessage(error) === INVALID_RESET_TOKEN_MESSAGE ? INVALID_RESET_TOKEN_MESSAGE : errorMessage(error))
      })
      .finally(() => {
        setChecking(false)
      })
  }, [])

  return (
    <AuthLayout>
      <div className="mb-8 lg:hidden">
        <Logo variant="dark" className="w-52" />
        <p className="mt-3 text-sm text-muted-foreground">Адмінпанель</p>
      </div>
      <h1 className="font-serif text-[2.15rem] font-medium">Новий пароль</h1>
      {done ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-muted-foreground">Пароль збережено. Увійдіть своїми даними.</p>
          <Button asChild className="w-full">
            <Link to="/login">Повернутися до входу</Link>
          </Button>
        </div>
      ) : checking ? (
        <p className="mt-6 text-sm text-muted-foreground">Перевіряємо посилання…</p>
      ) : loadError ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-destructive">{loadError}</p>
          <Button asChild className="w-full">
            <Link to="/forgot-password">Надіслати нові інструкції</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/login">Повернутися до входу</Link>
          </Button>
        </div>
      ) : (
        <form
          className="mt-8 space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            if (!token || submitting.current) return
            submitting.current = true
            try {
              await confirmPasswordReset(token, values.password)
              setDone(true)
            } catch (error) {
              form.setError('root', { message: errorMessage(error) })
            } finally {
              submitting.current = false
            }
          })}
        >
          <p className="text-sm text-muted-foreground">
            Пароль має містити від 10 до 128 символів.
            {expiresAt ? ` Посилання дійсне до ${formatDateTime(expiresAt)}.` : ''}
          </p>
          <PasswordField
            id="reset-password"
            label="Новий пароль"
            autoComplete="new-password"
            error={form.formState.errors.password?.message}
            registration={form.register('password')}
          />
          <PasswordField
            id="reset-password-confirm"
            label="Підтвердження пароля"
            autoComplete="new-password"
            error={form.formState.errors.confirmPassword?.message}
            registration={form.register('confirmPassword')}
          />
          {form.formState.errors.root ? (
            <p className="text-sm text-destructive" role="alert">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Зберегти пароль
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
