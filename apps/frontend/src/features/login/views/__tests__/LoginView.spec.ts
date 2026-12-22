import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { endSession, openLogin, submitLogin } from '@/lib/opnsenseSession'
import { reloadTo } from '@/lib/reload'
import LoginView from '../LoginView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))
vi.mock('@/lib/opnsenseSession', () => ({
  openLogin: vi.fn(),
  submitLogin: vi.fn(),
  endSession: vi.fn(),
}))

const form = { kind: 'form', csrf: { name: 'k', value: 'v' } } as const
const signedOut = { isAxiosError: true, response: { status: 401 } }
const session = (passwordChangeRequired = false) => ({
  username: 'root',
  csrf: 't',
  password_change_required: passwordChangeRequired ? '1' : '0',
})

async function mountView(path = '/login') {
  const pinia = createPinia()
  setActivePinia(pinia)
  // The password form's error message watches the route.
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<p />' } }],
  })
  await router.push(path)
  const wrapper = mount(LoginView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}

async function logIn(wrapper: Awaited<ReturnType<typeof mountView>>, password = 'right') {
  await wrapper.get('#username').setValue('admin')
  await wrapper.get('#password').setValue(password)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
  vi.mocked(getJson).mockRejectedValue(signedOut)
  vi.mocked(openLogin).mockResolvedValue(form)
})

describe('LoginView', () => {
  const started = vi.fn()
  bus.on('session:started', started)

  it('announces a failed login and marks the fields invalid', async () => {
    vi.mocked(submitLogin).mockResolvedValue(form)
    const wrapper = await mountView()
    await logIn(wrapper, 'wrong')

    // The alert is rendered when there is an error, as its own live region (role="alert").
    await vi.waitFor(() =>
      expect(wrapper.get('.v-alert[role="alert"]').text()).toBe('Wrong username or password.')
    )
    expect(wrapper.get('#password').attributes('aria-invalid')).toBe('true')
    expect((wrapper.get('#password').element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('.v-input--error').exists()).toBe(false)
    expect(started).not.toHaveBeenCalled()
  })

  // Disabled, it would not submit what a browser filled in but does not show to scripts.
  it('leaves the login button enabled', async () => {
    const wrapper = await mountView()
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(false)
  })

  it('does not send empty fields', async () => {
    const wrapper = await mountView()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(openLogin).not.toHaveBeenCalled()
    expect(wrapper.findAll('.v-input--error')).toHaveLength(2)
    expect(wrapper.text()).not.toContain('Enter a value.')
  })

  it('leads on to the dashboard after logging in', async () => {
    vi.mocked(submitLogin).mockResolvedValue({ kind: 'passed' })
    const wrapper = await mountView()
    vi.mocked(getJson).mockResolvedValue(session())
    await logIn(wrapper)

    expect(started).toHaveBeenCalledOnce()
    // The form stays until the dashboard is there.
    expect(wrapper.find('#username').exists()).toBe(true)
  })

  it('asks for a required password change, then loads the dashboard', async () => {
    vi.mocked(submitLogin).mockResolvedValue({ kind: 'passed' })
    const wrapper = await mountView()
    vi.mocked(getJson).mockResolvedValue(session(true))
    await logIn(wrapper)

    expect(started).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('You must change your password.')

    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    vi.mocked(getJson).mockResolvedValue(session())
    const shown = vi.fn()
    bus.on('notify', shown)
    await wrapper.get('#current-password').setValue('right')
    await wrapper.get('#new-password').setValue('newer')
    await wrapper.get('#confirm-password').setValue('newer')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(postJson).toHaveBeenCalledWith('/tensense/account/password', {
      account: { current: 'right', password: 'newer', confirm: 'newer' },
    })
    expect(started).toHaveBeenCalledOnce()
    expect(shown).toHaveBeenCalledExactlyOnceWith({
      severity: 'success',
      message: { key: 'login.password.saved' },
    })
    bus.off('notify', shown)
  })

  it('returns to the login form without a new page when the password change is cancelled', async () => {
    vi.mocked(getJson).mockResolvedValue(session(true))
    const wrapper = await mountView()
    const logout = wrapper.findAll('button').find((button) => button.text() === 'Logout')
    await logout?.trigger('click')
    await flushPromises()

    expect(endSession).toHaveBeenCalledOnce()
    expect(reloadTo).not.toHaveBeenCalled()
    expect(wrapper.find('#current-password').exists()).toBe(false)
    expect(wrapper.find('#username').exists()).toBe(true)
  })

  it('says when the firewall does not answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(getJson).mockRejectedValue(new Error('timeout'))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('Could not reach the firewall.')
  })

  it('keeps the form while logging in after a failed session check', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(getJson).mockRejectedValue(new Error('timeout'))
    vi.mocked(submitLogin).mockResolvedValue(form)
    const wrapper = await mountView()
    const field = wrapper.get('#username').element
    await logIn(wrapper, 'wrong')
    expect(wrapper.get('#username').element).toBe(field)
  })

  it('says that the session expired when loaded for that', async () => {
    const wrapper = await mountView('/login?expired')
    expect(wrapper.text()).toContain('Your session expired.')
  })

  it('leads on when it finds a session', async () => {
    vi.mocked(getJson).mockResolvedValue(session())
    await mountView()
    expect(started).toHaveBeenCalledOnce()
  })
})
