import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hasPermission } from './permissions.ts'

const page = readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8')
const types = readFileSync(new URL('../types/index.ts', import.meta.url), 'utf8')
const api = readFileSync(new URL('../api/settings.ts', import.meta.url), 'utf8')

assert.match(page, /Налаштування/)
assert.match(page, /Контактна інформація/)
assert.match(page, /Email для звернень із сайту/)
assert.match(page, /На цю адресу надходитимуть повідомлення, які гості надсилають через контактну форму сайту DAKH\./)
assert.match(page, /contactInboxEmail: hotel\.contactInboxEmail \?\? ''/)
assert.match(page, /disabled=\{!canEdit\}/)
assert.match(page, /loading=\{update\.isPending\}/)
assert.match(page, /toast\.success\('Налаштування збережено'\)/)
assert.match(page, /notifySettingsError/)
assert.equal(page.includes('localStorage'), false)
assert.match(page, /sm:grid-cols-2/)
assert.match(page, /sm:col-span-2/)
assert.match(page, /const canEdit = hasPermission\(user, 'settings\.update'\)/)
assert.doesNotMatch(page, /user\?\.role === 'owner' \|\| user\?\.role === 'admin'/)
assert.equal(hasPermission('owner', 'settings.update'), true)
assert.equal(hasPermission('admin', 'settings.update'), true)
assert.equal(hasPermission('manager', 'settings.update'), false)
assert.equal(hasPermission('receptionist', 'settings.update'), false)
assert.equal(hasPermission({ role: 'admin', permissions: ['settings.read'] }, 'settings.update'), false)
assert.equal(hasPermission({ role: 'receptionist', permissions: ['settings.update'] }, 'settings.update'), true)
assert.match(types, /contactInboxEmail: string \| null/)
assert.match(types, /contactInboxEmail\?: string/)
assert.match(api, /method: 'PATCH'/)
assert.doesNotMatch(page, /reset\(\)/)

const schema = page.slice(page.indexOf('const hotelSchema'), page.indexOf('const bookingSchema'))
assert.match(schema, /contactInboxEmail:/)
assert.match(schema, /\.email\(/)
assert.match(schema, /\.min\(1/)

console.log('contact inbox settings verified')
