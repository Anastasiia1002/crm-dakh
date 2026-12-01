import { apiRequest } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'

export type RoleAccessView = {
  note: string
  areas: { id: string; label: string; permissions: { key: string; label: string; action: string }[] }[]
  roles: {
    role: string
    label: string
    editable: boolean
    protected: boolean
    assignedCount: number
    permissions: string[]
    stored: boolean
  }[]
}

export async function getRoleAccess(signal?: AbortSignal): Promise<RoleAccessView> {
  const raw = await apiRequest<unknown>('/api/admin/role-access', { signal })
  return parseRoleAccess(raw)
}

export async function updateRoleAccess(role: string, permissions: string[]): Promise<RoleAccessView> {
  const raw = await apiRequest<unknown>(`/api/admin/role-access/${role}`, {
    method: 'PUT',
    body: { permissions },
  })
  return parseRoleAccess(raw)
}

export function parseRoleAccess(value: unknown): RoleAccessView {
  if (!isRecord(value) || typeof value.note !== 'string' || !Array.isArray(value.areas) || !Array.isArray(value.roles)) {
    throw new ApiError('Сервер повернув неповні доступи.', 502, 'INVALID_RESPONSE')
  }
  return value as RoleAccessView
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
