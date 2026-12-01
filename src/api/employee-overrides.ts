import { apiRequest } from '@/lib/api-client'
import { ApiError } from '@/lib/api-error'
import { type OverrideChoice } from '@/lib/employee-overrides'

export type EmployeeOverrideArea = {
  id: string
  label: string
  permissions: { key: string; label: string; action: string }[]
}

export type EmployeeOverrideView = {
  adminUserId: string
  role: string
  roleLabel: string
  protected: boolean
  areas: EmployeeOverrideArea[]
  rolePermissions: string[]
  overrides: { permission: string; state: 'allow' | 'deny' }[]
  effective: string[]
  note: string
}

export async function getEmployeeOverrides(adminUserId: string, signal?: AbortSignal): Promise<EmployeeOverrideView> {
  const raw = await apiRequest<unknown>(`/api/admin/users/${adminUserId}/permission-overrides`, { signal })
  return parseEmployeeOverrides(raw)
}

export async function updateEmployeeOverrides(
  adminUserId: string,
  overrides: { permission: string; state: OverrideChoice }[],
): Promise<EmployeeOverrideView> {
  const raw = await apiRequest<unknown>(`/api/admin/users/${adminUserId}/permission-overrides`, {
    method: 'PUT',
    body: { overrides },
  })
  return parseEmployeeOverrides(raw)
}

export async function resetEmployeeOverrides(adminUserId: string): Promise<EmployeeOverrideView> {
  const raw = await apiRequest<unknown>(`/api/admin/users/${adminUserId}/permission-overrides/reset`, {
    method: 'POST',
  })
  return parseEmployeeOverrides(raw)
}

export function parseEmployeeOverrides(value: unknown): EmployeeOverrideView {
  if (!isRecord(value) || typeof value.adminUserId !== 'string' || !isBackendRole(value.role)) {
    throw invalid()
  }
  if (typeof value.roleLabel !== 'string' || typeof value.protected !== 'boolean' || typeof value.note !== 'string') {
    throw invalid()
  }
  if (!Array.isArray(value.areas) || !Array.isArray(value.rolePermissions) || !Array.isArray(value.overrides) || !Array.isArray(value.effective)) {
    throw invalid()
  }
  const areas = value.areas.map(parseArea)
  const rolePermissions = value.rolePermissions.map(parseKey)
  const effective = value.effective.map(parseKey)
  const overrides = value.overrides.map(parseOverride)
  return {
    adminUserId: value.adminUserId,
    role: value.role,
    roleLabel: value.roleLabel,
    protected: value.protected,
    note: value.note,
    areas,
    rolePermissions,
    overrides,
    effective,
  }
}

function parseArea(value: unknown): EmployeeOverrideArea {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.label !== 'string' || !Array.isArray(value.permissions)) {
    throw invalid()
  }
  return {
    id: value.id,
    label: value.label,
    permissions: value.permissions.map((permission) => {
      if (!isRecord(permission) || typeof permission.key !== 'string' || typeof permission.label !== 'string' || typeof permission.action !== 'string') {
        throw invalid()
      }
      return { key: permission.key, label: permission.label, action: permission.action }
    }),
  }
}

function parseOverride(value: unknown): { permission: string; state: 'allow' | 'deny' } {
  if (!isRecord(value) || typeof value.permission !== 'string' || (value.state !== 'allow' && value.state !== 'deny')) {
    throw invalid()
  }
  return { permission: value.permission, state: value.state }
}

function parseKey(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw invalid()
  return value
}

function isBackendRole(value: unknown): value is string {
  return value === 'SUPER_ADMIN' || value === 'ADMIN' || value === 'MANAGER' || value === 'RECEPTIONIST'
}

function invalid(): ApiError {
  return new ApiError('Сервер повернув неповні індивідуальні доступи.', 502, 'INVALID_RESPONSE')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
