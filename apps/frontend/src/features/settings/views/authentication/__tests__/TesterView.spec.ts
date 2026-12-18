import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import TesterView from '../TesterView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ servers: ['Local Database', 'Directory'] })
  vi.mocked(postJson).mockReset()
})

async function mountView(pinia = createPinia()) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/authentication/tester')
  const wrapper = mount(TesterView, {
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return wrapper
}

const field = (name: string) => document.querySelector<HTMLInputElement>(`#authentication-${name}`)!
async function fill(name: string, value: string) {
  field(name).value = value
  field(name).dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
const test = async () => {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Test')!.click()
  await flushPromises()
}

describe('TesterView', () => {
  it('reads the attributes of a user that has none, which PHP sends as []', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      authenticated: true,
      groups: ['admins'],
      locations: [{ uri: '*', networks: [] }],
      attributes: [],
    })
    await mountView()
    await fill('username', 'root')
    await fill('password', 'secret')
    await test()
    expect(document.querySelector('[role=status]')!.textContent).toContain('admins')
    expect(document.querySelector('[role=alert]')!.textContent).toBe('')
  })

  it('starts afresh when it opens again', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      authenticated: true,
      groups: [],
      locations: [],
      attributes: {},
      errors: [],
    })
    const pinia = createPinia()
    const first = await mountView(pinia)
    await fill('username', 'alice')
    await fill('password', 'secret')
    await test()
    expect(document.querySelector('[role=status]')!.textContent).toContain('alice')
    first.unmount()

    await mountView(pinia)
    expect(field('username').value).toBe('')
    expect(document.querySelector('[role=status]')!.textContent).toBe('')
  })

  it('asks the plugin for the servers, the first chosen', async () => {
    await mountView()
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_tester/servers')
    const buttons = [...document.querySelectorAll('#authentication-authmode .v-btn')]
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Local Database', 'Directory'])
    expect(
      document.querySelector('#authentication-authmode .v-btn[aria-pressed=true]')!.textContent
    ).toContain('Local Database')
    expect(field('password').type).toBe('password')
  })

  it('does not say that there is no API', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('[role=note].v-alert').exists()).toBe(false)
  })

  it('sends the login, and shows who the user is', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      authenticated: true,
      groups: ['admins'],
      locations: [{ uri: '*', networks: [] }],
      attributes: { mail: 'a@example.com' },
    })
    await mountView()
    await fill('username', 'alice')
    await fill('password', 'hunter2')
    await test()
    expect(postJson).toHaveBeenCalledWith('/tensense/auth_tester/test', {
      tester: { server: 'Local Database', username: 'alice', password: 'hunter2' },
    })
    const status = document.querySelector('[role=status]')!.textContent!
    expect(status).toContain('User alice authenticated successfully.')
    expect(document.querySelector('[role=status] .v-card')!.className).toContain('border-success')
    expect(status).toContain('admins')
    expect(status).toContain('mail')
    expect(field('password').value).toBe('')
  })

  it('shows why a login failed, and keeps the password out of it', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'ok',
      authenticated: false,
      errors: ['Authentication failed.', 'ldap: invalid credentials'],
    })
    await mountView()
    await fill('username', 'alice')
    await fill('password', 'wrong')
    await test()
    const status = document.querySelector('[role=status]')!.textContent!
    expect(status).toContain('Authentication failed.')
    expect(status).toContain('ldap: invalid credentials')
    expect(status).not.toContain('wrong')
  })

  it('shows what is missing at its field, keeping what was typed', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'tester.password': 'A username and password must be specified.' },
    })
    await mountView()
    await fill('username', 'alice')
    await test()
    expect(
      document.querySelector('#authentication-password')!.closest('.field')!.textContent
    ).toContain('A username and password must be specified.')
    expect(field('username').value).toBe('alice')
  })
})
