import { PASSWORD_RESET_GENERIC_MESSAGE } from '@/api/password-reset'

const VALID_TOKEN = 'local-dev-reset-token-value-32chars'
const EXPIRED_TOKEN = 'expired-reset-token-value-32charsx'
const CONSUMED_TOKEN = 'consumed-reset-token-value-32char'

type MockToken = { token: string; expiresAt: string; consumed: boolean }

const tokens = new Map<string, MockToken>()
let requestCount = 0

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function issueToken() {
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
  tokens.set(VALID_TOKEN, { token: VALID_TOKEN, expiresAt, consumed: false })
  tokens.set(EXPIRED_TOKEN, { token: EXPIRED_TOKEN, expiresAt: new Date(Date.now() - 1000).toISOString(), consumed: false })
  tokens.set(CONSUMED_TOKEN, { token: CONSUMED_TOKEN, expiresAt, consumed: true })
}

async function readBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body || typeof init.body !== 'string') return {}
  try {
    const parsed: unknown = JSON.parse(init.body)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export async function handlePasswordResetMock(url: string, init?: RequestInit): Promise<Response | null> {
  if (!url.includes('/api/auth/password-reset/')) return null
  const path = new URL(url, 'http://localhost').pathname
  const body = await readBody(init)

  if (path.endsWith('/request')) {
    requestCount += 1
    const email = typeof body.email === 'string' ? body.email.trim() : ''
    if (!email || !email.includes('@')) {
      return json(400, { statusCode: 400, error: 'VALIDATION_ERROR', message: 'Перевірте електронну пошту' })
    }
    if (requestCount > 10) {
      return json(429, {
        statusCode: 429,
        error: 'RATE_LIMITED',
        message: 'Забагато спроб відновлення пароля. Спробуйте пізніше.',
        retryAfterSeconds: 42,
      })
    }
    issueToken()
    return json(200, { ok: true, message: PASSWORD_RESET_GENERIC_MESSAGE })
  }

  if (path.endsWith('/validate')) {
    const token = typeof body.token === 'string' ? body.token.trim() : ''
    const stored = tokens.get(token)
    if (!stored || stored.consumed || Date.parse(stored.expiresAt) <= Date.now()) {
      return json(400, {
        statusCode: 400,
        error: 'INVALID_RESET_TOKEN',
        message: 'Посилання для відновлення пароля недійсне або прострочене.',
      })
    }
    return json(200, { valid: true, expiresAt: stored.expiresAt })
  }

  if (path.endsWith('/confirm')) {
    const token = typeof body.token === 'string' ? body.token.trim() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (password.length < 10 || password.length > 128) {
      return json(400, { statusCode: 400, error: 'VALIDATION_ERROR', message: 'Перевірте пароль' })
    }
    const stored = tokens.get(token)
    if (!stored || stored.consumed || Date.parse(stored.expiresAt) <= Date.now()) {
      return json(400, {
        statusCode: 400,
        error: 'INVALID_RESET_TOKEN',
        message: 'Посилання для відновлення пароля недійсне або прострочене.',
      })
    }
    stored.consumed = true
    return json(200, { ok: true })
  }

  return json(404, { statusCode: 404, error: 'NOT_FOUND', message: 'Не знайдено' })
}

export function installPasswordResetMock(): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return
  issueToken()
  const original = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const mocked = await handlePasswordResetMock(url, init)
    return mocked ?? original(input, init)
  }
}

export const PASSWORD_RESET_MOCK_VALID_TOKEN = VALID_TOKEN
