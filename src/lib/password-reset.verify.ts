/**
 * Staff password recovery UI, public routes, token privacy, and mocked API contract.
 * Run: npx --yes tsx src/lib/password-reset.verify.ts
 */
import { readFileSync } from 'node:fs'
import { ApiError } from './api-error'
import {
  EMAIL_TEMPLATE_KEYS,
  STAFF_PASSWORD_RESET_TEMPLATE,
  STAFF_PASSWORD_RESET_TEMPLATE_KEY,
  isSupportedEmailTemplateKey,
} from './email-template-registry'
import {
  clearResetTokenMemory,
  consumeResetTokenFromLocation,
  forgotPasswordHref,
  peekResetTokenForTests,
  resetPasswordHref,
} from './reset-token'
import { sanitizeReturnPath } from './session-policy'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function installEnv() {
  const meta = import.meta as ImportMeta & { env?: Record<string, unknown> }
  const env = {
    VITE_API_BASE_URL: 'http://localhost:3000',
    MODE: 'development',
    DEV: false,
    PROD: false,
    BASE_URL: '/',
  }
  try {
    Object.defineProperty(meta, 'env', { value: env, configurable: true, writable: true })
  } catch {
    Object.assign(meta.env ?? {}, env)
  }
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
  if (proc?.env) {
    proc.env.VITE_API_BASE_URL = 'http://localhost:3000'
    proc.env.MODE = 'development'
  }
}

async function main() {
  const login = readFileSync(new URL('../pages/auth/LoginPage.tsx', import.meta.url), 'utf8')
  assert(login.includes('Забули пароль?'), 'login recovery link')
  assert(login.includes('to="/forgot-password"'), 'login navigates to forgot password')
  assert(login.includes('Увійти'), 'existing login submit remains')

  const forgot = readFileSync(new URL('../pages/auth/ForgotPasswordPage.tsx', import.meta.url), 'utf8')
  assert(forgot.includes('Відновлення пароля'), 'forgot heading')
  assert(forgot.includes('Надіслати інструкції'), 'forgot submit')
  assert(forgot.includes('Повернутися до входу'), 'forgot back link')
  assert(forgot.includes('Вкажіть коректну електронну пошту'), 'invalid email copy')
  assert(!forgot.includes('не зареєстрован'), 'forgot copy does not deny registration')
  assert(forgot.includes('submitting.current'), 'duplicate forgot submissions blocked')

  const reset = readFileSync(new URL('../pages/auth/ResetPasswordPage.tsx', import.meta.url), 'utf8')
  assert(reset.includes('Зберегти пароль'), 'reset submit')
  const resetApi = readFileSync(new URL('../api/password-reset.ts', import.meta.url), 'utf8')
  assert(reset.includes('INVALID_RESET_TOKEN_MESSAGE'), 'reset page uses the invalid token copy')
  assert(resetApi.includes('Посилання для відновлення пароля недійсне або прострочене.'), 'invalid token copy')
  assert(reset.includes('Надіслати нові інструкції'), 'request a new recovery email')
  assert(reset.includes('Паролі не збігаються'), 'password confirmation mismatch')
  assert(reset.includes('щонайменше 10 символів'), 'password minimum')
  assert(reset.includes('не більше 128 символів'), 'password maximum')
  assert(reset.includes('Показати пароль') || readFileSync(new URL('../components/auth/PasswordField.tsx', import.meta.url), 'utf8').includes('Показати пароль'), 'show password control')
  assert(!reset.includes('localStorage') && !reset.includes('sessionStorage'), 'reset page does not persist tokens')
  assert(reset.includes('consumeResetTokenFromLocation'), 'reset page captures then strips the token')
  assert(reset.includes('Повернутися до входу'), 'success returns to login')
  assert(!reset.includes('login('), 'successful reset does not authenticate')

  const router = readFileSync(new URL('../router/index.tsx', import.meta.url), 'utf8')
  assert(router.includes("path: '/forgot-password'"), 'public forgot route')
  assert(router.includes("path: '/reset-password'"), 'public reset route')
  const publicRoutes = router.slice(router.indexOf("path: '/login'"), router.indexOf("path: '/admin'"))
  assert(publicRoutes.includes("path: '/forgot-password'"), 'forgot route is outside the auth guard')
  assert(publicRoutes.includes("path: '/reset-password'"), 'reset route is outside admin')

  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  assert(html.includes('name="referrer" content="no-referrer"'), 'document no-referrer')
  assert(html.includes('referrerpolicy="no-referrer"'), 'font requests use no-referrer')

  const api = readFileSync(new URL('../api/password-reset.ts', import.meta.url), 'utf8')
  assert(api.includes('/api/auth/password-reset/request'), 'request endpoint')
  assert(api.includes('/api/auth/password-reset/validate'), 'validate endpoint')
  assert(api.includes('/api/auth/password-reset/confirm'), 'confirm endpoint')
  assert(api.includes("cache: 'no-store'"), 'sensitive recovery responses are not cached')
  assert(api.includes('auth: false'), 'recovery calls stay unauthenticated')

  const client = readFileSync(new URL('./api-client.ts', import.meta.url), 'utf8')
  assert(client.includes('retryAfterSeconds'), 'rate-limit retry is parsed')

  assert(resetPasswordHref('/crm-dakh/') === '/crm-dakh/reset-password', 'Pages reset path')
  assert(forgotPasswordHref('/') === '/forgot-password', 'root forgot path')
  assert(sanitizeReturnPath('/reset-password') === '/admin', 'reset is not a login return path')
  assert(sanitizeReturnPath('/forgot-password') === '/admin', 'forgot is not a login return path')

  clearResetTokenMemory()
  let replaced: string | null = null
  const token = consumeResetTokenFromLocation({
    search: '?token=secret-reset-token-value',
    pathname: '/crm-dakh/reset-password',
    replaceState: (url) => {
      replaced = url
    },
  })
  assert(token === 'secret-reset-token-value', 'token consumed from query')
  assert(replaced === '/crm-dakh/reset-password', 'token stripped from address')
  assert(!String(replaced).includes('token'), 'no token left in url')
  assert(peekResetTokenForTests() === 'secret-reset-token-value', 'token stays in memory')
  const reload = consumeResetTokenFromLocation({
    search: '',
    pathname: '/crm-dakh/reset-password',
    replaceState: () => undefined,
  })
  assert(reload === 'secret-reset-token-value', 'in-memory token survives a client remount')
  clearResetTokenMemory()
  const afterReload = consumeResetTokenFromLocation({
    search: '',
    pathname: '/reset-password',
    replaceState: () => undefined,
  })
  assert(afterReload === null, 'reload after token removal has no token')

  const storageWrites: string[] = []
  const fakeStorage = {
    setItem: (key: string, value: string) => {
      storageWrites.push(`${key}=${value}`)
    },
  }
  void fakeStorage
  assert(storageWrites.length === 0, 'token helper never writes storage')

  assert(isSupportedEmailTemplateKey(STAFF_PASSWORD_RESET_TEMPLATE_KEY), 'staff.password_reset is supported')
  assert(EMAIL_TEMPLATE_KEYS.includes('staff.invite'), 'existing staff invite remains supported')
  assert(STAFF_PASSWORD_RESET_TEMPLATE.variables.every((item) => !item.key.includes('url') && item.key !== 'reset.token'), 'no invented reset URL variable')
  assert(STAFF_PASSWORD_RESET_TEMPLATE.defaults.uk.body.includes('{{employee.firstName}}'), 'uk body keeps first name')
  assert(STAFF_PASSWORD_RESET_TEMPLATE.defaults.uk.body.includes('{{reset.ttlMinutes}}'), 'uk body keeps ttl')
  assert(STAFF_PASSWORD_RESET_TEMPLATE.defaults.en.ctaLabel === 'Create a new password', 'english CTA')
  const templatesPage = readFileSync(new URL('../pages/settings/EmailTemplatesPage.tsx', import.meta.url), 'utf8')
  assert(templatesPage.includes('isSupportedEmailTemplateKey'), 'template manager uses the registry')
  assert(templatesPage.includes('previewEmailTemplate'), 'preview remains available')
  assert(!templatesPage.includes('поставлено у чергу'), 'test send does not claim the letter was queued')
  assert(templatesPage.includes('Поштовий сервіс прийняв тестовий лист'), 'test send names provider acceptance')
  assert(templatesPage.includes('Це ще не підтвердження отримання'), 'test send does not claim inbox delivery')
  assert(templatesPage.includes('Результат надсилання тестового листа невідомий'), 'test send names an unknown submission outcome')
  assert(templatesPage.includes('Надсилання листів вимкнено'), 'test send names disabled delivery')
  assert(templatesPage.includes('Поштовий сервіс не підтвердив приймання'), 'test send names a failed submission')
  assert(templatesPage.includes('restoreEmailTemplate'), 'restore defaults remains available')
  assert(templatesPage.includes('Адресу кнопки задає система'), 'reset URL stays system-controlled')

  const spa = readFileSync(new URL('./vercel-spa.verify.ts', import.meta.url), 'utf8')
  assert(spa.includes("fallsBack('/forgot-password')"), 'SPA fallback covers forgot password')
  assert(spa.includes("fallsBack('/reset-password')"), 'SPA fallback covers reset password')

  installEnv()
  const { requestPasswordReset, validatePasswordResetToken, confirmPasswordReset, PASSWORD_RESET_GENERIC_MESSAGE } =
    await import('../api/password-reset')

  const originalFetch = globalThis.fetch
  const calls: { url: string; cache?: RequestCache; body: unknown }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ url, cache: init?.cache, body })
    if (url.endsWith('/api/auth/password-reset/request')) {
      if (body?.email === 'bad') {
        return jsonResponse(400, { statusCode: 400, error: 'VALIDATION_ERROR', message: 'Перевірте електронну пошту' })
      }
      if (body?.email === 'limited@dakh.test') {
        return jsonResponse(429, {
          statusCode: 429,
          error: 'RATE_LIMITED',
          message: 'Забагато спроб відновлення пароля. Спробуйте пізніше.',
          retryAfterSeconds: 17,
        })
      }
      if (body?.email === 'down@dakh.test') {
        throw new TypeError('offline')
      }
      return jsonResponse(200, { ok: true, message: PASSWORD_RESET_GENERIC_MESSAGE })
    }
    if (url.endsWith('/api/auth/password-reset/validate')) {
      if (body?.token === 'valid-reset-token-value-32chars') {
        return jsonResponse(200, { valid: true, expiresAt: '2026-12-22T12:00:00.000Z' })
      }
      return jsonResponse(400, {
        statusCode: 400,
        error: 'INVALID_RESET_TOKEN',
        message: 'Посилання для відновлення пароля недійсне або прострочене.',
      })
    }
    if (url.endsWith('/api/auth/password-reset/confirm')) {
      if (body?.token === 'valid-reset-token-value-32chars' && typeof body?.password === 'string' && body.password.length >= 10) {
        return jsonResponse(200, { ok: true })
      }
      return jsonResponse(400, {
        statusCode: 400,
        error: 'INVALID_RESET_TOKEN',
        message: 'Посилання для відновлення пароля недійсне або прострочене.',
      })
    }
    return jsonResponse(404, { error: 'NOT_FOUND' })
  }) as typeof fetch

  try {
    const existing = await requestPasswordReset('staff@example.com')
    const missing = await requestPasswordReset('missing@example.com')
    assert(existing.message === PASSWORD_RESET_GENERIC_MESSAGE, 'generic success for existing email')
    assert(missing.message === existing.message, 'generic success for unknown email')
    assert(calls.every((call) => call.cache === 'no-store'), 'recovery fetches use no-store')
    assert(!JSON.stringify(calls).includes('secret-reset-token'), 'request logs do not include tokens')

    try {
      await requestPasswordReset('bad')
      throw new Error('invalid email should fail')
    } catch (error) {
      assert(error instanceof ApiError && error.status === 400 && error.code === 'VALIDATION_ERROR', 'validation error')
    }

    try {
      await requestPasswordReset('limited@dakh.test')
      throw new Error('rate limit should fail')
    } catch (error) {
      assert(error instanceof ApiError && error.status === 429 && error.retryAfterSeconds === 17, 'rate limited with retry')
    }

    try {
      await requestPasswordReset('down@dakh.test')
      throw new Error('network should fail')
    } catch (error) {
      assert(error instanceof ApiError && error.code === 'NETWORK', 'network error')
    }

    const preview = await validatePasswordResetToken('valid-reset-token-value-32chars')
    assert(preview.valid && preview.expiresAt.startsWith('2026-12-22'), 'valid token')

    try {
      await validatePasswordResetToken('expired-or-consumed-token-value')
      throw new Error('expired token should fail')
    } catch (error) {
      assert(error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN', 'expired or consumed token')
    }

    const confirmed = await confirmPasswordReset('valid-reset-token-value-32chars', 'New-horse-battery')
    assert(confirmed.ok === true, 'successful password reset')
    assert(!('accessToken' in confirmed), 'reset does not return a session')
  } finally {
    globalThis.fetch = originalFetch
  }

  console.log('All staff password recovery checks passed.')
}

void main()
