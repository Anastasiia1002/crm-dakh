import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const page = readFileSync(new URL('../pages/settings/SettingsPage.tsx', import.meta.url), 'utf8')
const types = readFileSync(new URL('../types/index.ts', import.meta.url), 'utf8')

assert.match(page, /Контактна інформація/)
assert.match(page, /Години роботи та проживання/)
assert.match(page, /Соціальні мережі та месенджери/)
assert.match(page, /phoneSecondary/)
assert.match(page, /receptionHours/)
assert.match(page, /instagramUrl/)
assert.match(page, /facebookUrl/)
assert.match(page, /telegramUrl/)
assert.match(page, /viberUrl/)
assert.match(page, /whatsappUrl/)
assert.match(page, /Email для звернень із сайту/)
assert.doesNotMatch(page, /TabsTrigger[^>]*>Контакт/)
assert.match(types, /phoneSecondary\?: string \| null/)
assert.match(types, /whatsappUrl\?: string \| null/)

console.log('public contact settings verified')
