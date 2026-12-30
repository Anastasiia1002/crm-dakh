/**
 * Individual employee overrides stay on the employee card and keep the role matrix unchanged.
 * Run: npx --yes tsx src/lib/employee-overrides.verify.ts
 */
import { readFileSync } from 'node:fs'
import { parseEmployeeOverrides } from '../api/employee-overrides'
import {
  EMPLOYEE_OVERRIDE_NOTE,
  choicesFromView,
  effectivePermissionKeys,
  exceptionCount,
  inheritedForSelection,
  overridePayload,
} from './employee-overrides'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

const areas = [
  {
    id: 'bookings',
    label: 'Бронювання',
    permissions: [
      { key: 'bookings.update', label: 'Редагування', action: 'edit' },
      { key: 'bookings.reassign', label: 'Переселення', action: 'reassign' },
    ],
  },
]
const choices = choicesFromView(areas, [
  { permission: 'bookings.reassign', state: 'allow' },
  { permission: 'bookings.update', state: 'deny' },
])
assert(choices['bookings.update'] === 'deny', 'deny is kept')
assert(choices['bookings.reassign'] === 'allow', 'allow is kept')
const effective = effectivePermissionKeys(['bookings.update', 'bookings.read'], choices)
assert(effective.has('bookings.reassign') && !effective.has('bookings.update') && effective.has('bookings.read'), 'allow and deny overlay the role')
assert(exceptionCount(choices) === 2, 'two explicit exceptions')
assert(overridePayload(choices).overrides.length === 2, 'inherit is omitted from the save')

const afterRoleChange = inheritedForSelection({
  savedRole: 'RECEPTIONIST',
  savedPermissions: ['bookings.update'],
  selectedRole: 'MANAGER',
  roles: [{ role: 'MANAGER', permissions: ['bookings.read'] }],
})
assert(afterRoleChange.followsSelection && afterRoleChange.permissions.includes('bookings.read'), 'selected role supplies inherited access')
assert(choices['bookings.reassign'] === 'allow', 'role preview does not clear explicit overrides')
const missingRoles = inheritedForSelection({
  savedRole: 'RECEPTIONIST',
  savedPermissions: ['bookings.update'],
  selectedRole: 'MANAGER',
  roles: undefined,
})
assert(!missingRoles.followsSelection && missingRoles.permissions.includes('bookings.update'), 'without the role list the assigned role stays visible')

const parsed = parseEmployeeOverrides({
  adminUserId: 'desk',
  role: 'RECEPTIONIST',
  roleLabel: 'Ресепшн',
  protected: false,
  note: EMPLOYEE_OVERRIDE_NOTE,
  areas,
  rolePermissions: ['bookings.update'],
  overrides: [{ permission: 'bookings.reassign', state: 'allow' }],
  effective: ['bookings.update', 'bookings.reassign'],
})
assert(parsed.overrides[0]?.state === 'allow', 'parser keeps an explicit allow')

let rejected = false
try {
  parseEmployeeOverrides({ adminUserId: 'desk' })
} catch {
  rejected = true
}
assert(rejected, 'incomplete payload is rejected')

const helper = readFileSync(new URL('./employee-overrides.ts', import.meta.url), 'utf8')
const panel = readFileSync(new URL('../pages/users/EmployeeOverridesPanel.tsx', import.meta.url), 'utf8')
const users = readFileSync(new URL('../pages/users/UsersPage.tsx', import.meta.url), 'utf8')
const matrix = readFileSync(new URL('../pages/users/RoleAccessPanel.tsx', import.meta.url), 'utf8')
assert(helper.includes(EMPLOYEE_OVERRIDE_NOTE), 'the explanation sentence is the employee-override copy')
assert(panel.includes('EMPLOYEE_OVERRIDE_NOTE'), 'employee card explains that only this employee changes')
assert(panel.includes('Індивідуальні доступи'), 'section title is on the employee card')
assert(panel.includes('За роллю') && panel.includes('Дозволити') && panel.includes('Заборонити'), 'three states')
assert(panel.includes('Роль дозволяє') && panel.includes('Роль не дає'), 'inherited role result is visible')
assert(panel.includes('Є доступ') && panel.includes('Немає доступу'), 'effective access is visible')
assert(panel.includes('Індивідуальний виняток'), 'exceptions are marked')
assert(panel.includes('Скинути до прав ролі'), 'reset action stays on the employee editor')
assert(panel.includes('hasPermission'), 'individual allows stay within the actor grant scope')
assert(panel.includes('ConfirmDialog'), 'reset asks for confirmation')
assert(panel.includes("status === 404"), 'missing endpoint hides the section')
assert(panel.includes('<details'), 'permission modules are collapsible')
assert(panel.includes('type="radio"'), 'states are keyboard radios')
assert(panel.includes('Показати лише індивідуальні винятки'), 'exceptions can be filtered')
assert(panel.includes('isNonDelegablePermission'), 'Choice sync cannot be allowed as an individual override')
assert(!panel.includes('Працівник:'), 'employee identity is not repeated under the editor header')
const editor = readFileSync(new URL('../pages/users/UserEditorPage.tsx', import.meta.url), 'utf8')
assert(editor.includes('EmployeeOverridesPanel'), 'user editor hosts individual access')
assert(!users.includes('EditUserDialog'), 'the overloaded edit modal is gone')
assert(users.includes('userEditorPath'), 'edit navigates to the dedicated user page')
assert(!matrix.includes('Індивідуальні доступи'), 'role matrix does not list individual employees')
assert(!matrix.includes('EmployeeOverridesPanel'), 'role matrix is not the employee editor')

console.log('PASS: employee overrides stay on the employee card')
