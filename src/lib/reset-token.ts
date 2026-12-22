const TOKEN_QUERY = 'token'

let memoryToken: string | null = null

export function resetPasswordHref(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '')
  return `${base}/reset-password`
}

export function forgotPasswordHref(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '')
  return `${base}/forgot-password`
}

/** Keep the reset token in memory only and drop it from the visible URL. */
export function consumeResetTokenFromLocation(options: {
  search?: string
  pathname?: string
  replaceState?: (url: string, title: string) => void
}): string | null {
  const search = options.search ?? (typeof window === 'undefined' ? '' : window.location.search)
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const fromUrl = params.get(TOKEN_QUERY)?.trim() || null
  if (fromUrl) {
    memoryToken = fromUrl
    const pathname = options.pathname ?? (typeof window === 'undefined' ? '/reset-password' : window.location.pathname)
    const replace =
      options.replaceState ??
      ((url: string, title: string) => {
        if (typeof window.history?.replaceState === 'function') window.history.replaceState(null, title, url)
      })
    replace(pathname, '')
    return fromUrl
  }
  return memoryToken
}

export function peekResetTokenForTests(): string | null {
  return memoryToken
}

export function clearResetTokenMemory(): void {
  memoryToken = null
}

export function applyResetPagePrivacy(): void {
  if (typeof document === 'undefined') return
  let meta = document.querySelector('meta[name="referrer"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute('name', 'referrer')
    document.head.appendChild(meta)
  }
  meta.setAttribute('content', 'no-referrer')
}

export { TOKEN_QUERY as RESET_TOKEN_QUERY }
