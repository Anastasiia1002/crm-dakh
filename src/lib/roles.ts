import { ApiError } from '@/lib/api-error'
import { hasPermission, inviteableFrontendRoles, roleOf, type AccessSubject } from '@/lib/permissions'
import type { UserRole } from '@/types'

export const backendRoleToFrontend = {
  SUPER_ADMIN: 'owner',
  ADMIN: 'admin',
  MANAGER: 'manager',
  RECEPTIONIST: 'receptionist',
} as const satisfies Record<string, UserRole>

export type BackendAdminRole = keyof typeof backendRoleToFrontend

export const frontendRoleToBackend = {
  owner: 'SUPER_ADMIN',
  admin: 'ADMIN',
  manager: 'MANAGER',
  receptionist: 'RECEPTIONIST',
} as const satisfies Record<UserRole, BackendAdminRole>

export function mapBackendRole(role: string): UserRole {
  if (isBackendAdminRole(role)) return backendRoleToFrontend[role]
  throw new ApiError('Невідома роль користувача', 0, 'UNKNOWN_ROLE')
}

export function mapFrontendRole(role: UserRole): BackendAdminRole {
  return frontendRoleToBackend[role]
}

export function canAccessUsersManagement(role: AccessSubject) {
  return hasPermission(role, 'users.read')
}

export function canCreateAdminUsers(role: AccessSubject) {
  return hasPermission(role, 'users.create')
}

export function canUpdateAdminUsers(role: AccessSubject) {
  return hasPermission(role, 'users.update')
}

export function canInviteAdminUsers(role: AccessSubject) {
  return hasPermission(role, 'users.invite')
}

export function canChangeAdminRoleOrActive(role: AccessSubject) {
  return hasPermission(role, 'users.roles.manage')
}

export function canDeactivateUsers(role: AccessSubject) {
  return hasPermission(role, 'users.deactivate')
}

export function canManageAdminAccount(actorRole: AccessSubject, target: { role: UserRole }) {
  const role = roleOf(actorRole)
  if (role === 'owner') return true
  if (role === 'admin') return target.role !== 'owner'
  if (role === 'manager') return target.role === 'receptionist'
  return false
}

export function canManageAccommodations(role: AccessSubject) {
  return hasPermission(role, 'accommodations.write')
}

export function canManageRoomAvailability(role: AccessSubject) {
  return hasPermission(role, 'accommodations.availability')
}

export function canResetStaffPasswords(role: AccessSubject) {
  return hasPermission(role, 'users.password')
}

export function canRevokeStaffSessions(role: AccessSubject) {
  return hasPermission(role, 'users.sessions')
}

export function canManageRates(role: AccessSubject) {
  return hasPermission(role, 'pricing.update')
}

export function canManageAdminServices(role: AccessSubject) {
  return hasPermission(role, 'services.update')
}

export function canReassignBookingRoom(role: AccessSubject) {
  return hasPermission(role, 'bookings.reassign')
}

export function canReadGuests(role: AccessSubject) {
  return hasPermission(role, 'guests.read')
}

export function canWriteGuests(role: AccessSubject) {
  return hasPermission(role, 'guests.update')
}

export function canExportGuests(role: AccessSubject) {
  return hasPermission(role, 'guests.export')
}

export function canImportGuests(role: AccessSubject) {
  return hasPermission(role, 'guests.import')
}

export function canReadAnalytics(role: AccessSubject) {
  return hasPermission(role, 'analytics.read')
}

export function canReadAudit(role: AccessSubject) {
  return hasPermission(role, 'audit.read')
}

export function canExportAudit(role: AccessSubject) {
  return hasPermission(role, 'audit.export')
}

export function canCancelBookings(role: AccessSubject) {
  return hasPermission(role, 'bookings.cancel')
}

export function canInviteRole(actor: AccessSubject, target: UserRole) {
  return (inviteableFrontendRoles(actor) as UserRole[]).includes(target)
}

function isBackendAdminRole(role: string): role is BackendAdminRole {
  return Object.prototype.hasOwnProperty.call(backendRoleToFrontend, role)
}
