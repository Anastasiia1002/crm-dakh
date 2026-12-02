export const EMPLOYEE_OVERRIDE_NOTE =
  'Індивідуальні налаштування змінюють доступ лише цього працівника. Доступи ролі та інших працівників залишаються без змін.'

export type OverrideChoice = 'inherit' | 'allow' | 'deny'

export function isOverrideChoice(value: unknown): value is OverrideChoice {
  return value === 'inherit' || value === 'allow' || value === 'deny'
}

export function choicesFromView(
  areas: readonly { permissions: readonly { key: string }[] }[],
  overrides: readonly { permission: string; state: string }[],
): Record<string, OverrideChoice> {
  const choices: Record<string, OverrideChoice> = {}
  for (const area of areas) {
    for (const permission of area.permissions) choices[permission.key] = 'inherit'
  }
  for (const item of overrides) {
    if (item.permission in choices && (item.state === 'allow' || item.state === 'deny')) {
      choices[item.permission] = item.state
    }
  }
  return choices
}

export function overridePayload(choices: Readonly<Record<string, OverrideChoice>>) {
  return {
    overrides: Object.entries(choices)
      .filter((entry): entry is [string, 'allow' | 'deny'] => entry[1] === 'allow' || entry[1] === 'deny')
      .map(([permission, state]) => ({ permission, state })),
  }
}

export function exceptionCount(choices: Readonly<Record<string, OverrideChoice>>): number {
  return Object.values(choices).filter((state) => state !== 'inherit').length
}

export function effectivePermissionKeys(
  inherited: readonly string[],
  choices: Readonly<Record<string, OverrideChoice>>,
): Set<string> {
  const effective = new Set(inherited)
  for (const [key, state] of Object.entries(choices)) {
    if (state === 'allow') effective.add(key)
    else if (state === 'deny') effective.delete(key)
  }
  return effective
}

/**
 * A role selected in the form but not yet saved changes only the inherited
 * preview. Explicit allow/deny choices stay with this employee.
 */
export function inheritedForSelection(input: {
  savedRole: string
  savedPermissions: readonly string[]
  selectedRole: string
  roles: readonly { role: string; permissions: readonly string[] }[] | undefined
}): { permissions: readonly string[]; followsSelection: boolean } {
  if (input.selectedRole === input.savedRole) {
    return { permissions: input.savedPermissions, followsSelection: true }
  }
  const match = input.roles?.find((role) => role.role === input.selectedRole)
  if (!match) return { permissions: input.savedPermissions, followsSelection: false }
  return { permissions: match.permissions, followsSelection: true }
}
