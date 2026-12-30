/**
 * User management uses a dedicated editor and keeps role grants separate from employee overrides.
 * Run: npx --yes tsx src/lib/users-rbac.verify.ts
 */
import { readFileSync } from 'node:fs'
import { userEditorPath, usersListPage, usersListPath } from './users-list-query'

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message)
}

assert(usersListPage('2') === 2, 'list page is restored from the query')
assert(usersListPage('0') === 1, 'invalid page falls back to the first page')
assert(usersListPath('tab=users&page=3') === '/admin/users?tab=users&page=3', 'returning to the list keeps pagination')
assert(userEditorPath('abc', 'tab=users&page=3').includes('/admin/users/abc/edit'), 'editor route is dedicated')
assert(userEditorPath('abc', 'tab=users&page=3').includes('page=3'), 'editor keeps the list query for back navigation')

const router = readFileSync(new URL('../router/index.tsx', import.meta.url), 'utf8')
const users = readFileSync(new URL('../pages/users/UsersPage.tsx', import.meta.url), 'utf8')
const editor = readFileSync(new URL('../pages/users/UserEditorPage.tsx', import.meta.url), 'utf8')
const matrix = readFileSync(new URL('../pages/users/RoleAccessPanel.tsx', import.meta.url), 'utf8')

assert(router.includes("path: 'users/:userId/edit'"), 'editor route is registered')
assert(users.includes('USERS_PAGE_TAB_LABEL'), 'existing users tabs stay in place')
assert(users.includes('UsersSectionTabs'), 'users tabs keep the active section in view')
assert(users.includes("requested === 'access' && canManageAccess && !roleAccess.isFetched"), 'roles tab URL waits for the role access query')
assert(users.includes("tab === 'users' && key === 'page'"), 'users pagination stays in the list URL')
assert(!users.includes('Редагувати користувача'), 'edit no longer opens a modal')
assert(editor.includes('Основна інформація'), 'editor has the profile section')
assert(editor.includes('Індивідуальні доступи') || editor.includes('EmployeeOverridesPanel'), 'editor has individual access')
assert(editor.includes('Основну інформацію збережено, але індивідуальні доступи не оновлено'), 'partial save is explicit')
assert(!editor.includes('setChoices(null)'), 'failed permission save keeps unsaved override drafts')
assert(editor.includes('if (saving) return'), 'duplicate save is ignored while a request is in flight')
assert(editor.includes("invalidateQueries({ queryKey: ['session'] })"), 'session permissions refresh after save attempts')
assert(editor.includes('useBlocker'), 'unsaved editor changes are blocked')
assert(editor.includes('Змінити роль працівника?'), 'role change asks for confirmation')
assert(editor.includes('status === 403'), 'editor shows a permission-denied state')
assert(matrix.includes('Незбережених змін'), 'role matrix counts unsaved changes')
assert(matrix.includes('Зберегти зміни'), 'role matrix saves explicitly')
assert(matrix.includes('Індивідуальні винятки цих працівників зберігаються'), 'role save explains override preservation')
assert(matrix.includes('Недоступно'), 'unsupported actions are marked unavailable')
assert(matrix.includes('isNonDelegablePermission'), 'Choice sync stays non-delegable in the role matrix')
assert(matrix.includes('не делегується'), 'non-delegable permissions are labeled')
assert(matrix.includes('lg:hidden'), 'mobile role permissions stack')
assert(matrix.includes('useBlocker'), 'unsaved role grants are blocked')
assert(matrix.includes('Захищена системна роль'), 'protected system roles are labeled')
assert(users.includes('roleAccessDirty'), 'leaving a dirty roles tab asks first')

console.log('PASS: users RBAC editor and role matrix')
