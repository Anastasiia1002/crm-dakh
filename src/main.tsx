import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/hooks/useAuth'
import { claimStaleChunkReload, currentBuildId, hasUnsavedWork, noteRecoveredBuild } from '@/lib/chunk-load'
import { queryClient } from '@/lib/queryClient'
import { installPasswordResetMock } from '@/mocks/password-reset-mock'
import { router } from '@/router'
import './index.css'

if (import.meta.env.DEV) {
  installPasswordResetMock()
}

try {
  noteRecoveredBuild(currentBuildId(document), window.sessionStorage)
} catch {
  /* A blocked session store must not stop the shell from starting. */
}

window.addEventListener('vite:preloadError', (event) => {
  try {
    if (!claimStaleChunkReload(event, currentBuildId(document), window.sessionStorage, { unsaved: hasUnsavedWork() })) {
      return
    }
  } catch {
    return
  }
  event.preventDefault()
  window.location.reload()
})

const root = document.getElementById('root')
if (!root) throw new Error('Root element missing')

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#fffcf7',
              border: '1px solid #d9cfc0',
              color: '#2a1f1a',
              fontFamily: 'Manrope, sans-serif',
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
