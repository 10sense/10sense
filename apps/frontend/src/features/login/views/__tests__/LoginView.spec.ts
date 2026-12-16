import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { submitLogin } from '@/lib/opnsenseSession'
import LoginView from '../LoginView.vue'

vi.mock('@/lib/opnsenseSession', () => ({
  fetchSession: vi.fn(async () => ({ kind: 'signedOut', csrf: { name: 'k', value: 'v' } })),
  submitLogin: vi.fn(async () => ({ kind: 'signedOut', csrf: { name: 'k', value: 'v' } })),
  endSession: vi.fn(),
}))

async function mountView(path = '/login') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'Login', component: LoginView },
      { path: '/dashboard', name: 'Dashboard', component: { template: '<p />' } },
      { path: '/:p(.*)*', component: { template: '<p />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(LoginView, { global: { plugins: [createPinia(), router] } })
  return { router, wrapper }
}

describe('LoginView', () => {
  it('announces a failed login and marks the fields invalid', async () => {
    const { wrapper } = await mountView()
    await flushPromises()

    await wrapper.get('#username').setValue('admin')
    await wrapper.get('#password').setValue('wrong')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    // The alert is rendered when there is an error, as its own live region (role="alert").
    await vi.waitFor(() =>
      expect(wrapper.get('.v-alert[role="alert"]').text()).toBe('Wrong username or password.')
    )
    expect(wrapper.get('#password').attributes('aria-invalid')).toBe('true')
    expect((wrapper.get('#password').element as HTMLInputElement).value).toBe('')
  })

  it('goes to the dashboard after logging in', async () => {
    vi.mocked(submitLogin).mockResolvedValueOnce({
      kind: 'signedIn',
      passwordChangeRequired: false,
    })
    const { router, wrapper } = await mountView()
    await flushPromises()

    await wrapper.get('#username').setValue('admin')
    await wrapper.get('#password').setValue('right')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('Dashboard')
    // The signed-in content never replaced the form on the way out.
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Logout')
  })

  it('stays on the page when the password must be changed', async () => {
    vi.mocked(submitLogin).mockResolvedValueOnce({ kind: 'signedIn', passwordChangeRequired: true })
    const { router, wrapper } = await mountView()
    await flushPromises()

    await wrapper.get('#username').setValue('admin')
    await wrapper.get('#password').setValue('right')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('Login')
  })

  it.each([
    ['/routing/static?x=1', '/routing/static?x=1'],
    ['//evil.example/x', '/dashboard'],
    ['/\\evil.example', '/dashboard'],
    ['https://evil.example/', '/dashboard'],
    ['/login', '/dashboard'],
  ])('after logging in, goes back to %s (or the dashboard)', async (redirect, landed) => {
    vi.mocked(submitLogin).mockResolvedValueOnce({
      kind: 'signedIn',
      passwordChangeRequired: false,
    })
    const { router, wrapper } = await mountView(`/login?redirect=${encodeURIComponent(redirect)}`)
    await flushPromises()

    await wrapper.get('#username').setValue('admin')
    await wrapper.get('#password').setValue('right')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe(landed)
  })
})
