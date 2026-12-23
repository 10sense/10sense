import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { postJson } from '@/lib/api'
import PasswordForm from '../PasswordForm.vue'

vi.mock('@/lib/api', () => ({ postJson: vi.fn() }))

// The error message of the form watches the route.
const mountForm = () =>
  mount(PasswordForm, { global: { plugins: [createPinia()], stubs: { ActionError: true } } })

const valid = (wrapper: ReturnType<typeof mountForm>) =>
  wrapper.emitted('update:valid')?.at(-1)?.[0]

beforeEach(() => vi.resetAllMocks())

describe('PasswordForm', () => {
  it('may be sent once all fields are filled in and the new passwords match', async () => {
    const wrapper = mountForm()
    expect(valid(wrapper)).toBeFalsy()

    await wrapper.get('#current-password').setValue('old')
    await wrapper.get('#new-password').setValue('newer')
    expect(valid(wrapper)).toBeFalsy()

    await wrapper.get('#confirm-password').setValue('other')
    expect(valid(wrapper)).toBeFalsy()
    await vi.waitFor(() => expect(wrapper.text()).toContain('The passwords do not match.'))

    await wrapper.get('#confirm-password').setValue('newer')
    expect(valid(wrapper)).toBe(true)
  })

  it('allows another try after a refusal, whose message leaves with an edit', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'account.password': 'Too short' },
    })
    const wrapper = mountForm()
    await wrapper.get('#current-password').setValue('old')
    await wrapper.get('#new-password').setValue('newer')
    await wrapper.get('#confirm-password').setValue('newer')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('Too short'))
    expect(valid(wrapper)).toBe(true)

    await wrapper.get('#confirm-password').setValue('longer password')
    expect(wrapper.get('#new-password').attributes('aria-invalid')).toBe('true')
    await wrapper.get('#new-password').setValue('longer password')
    expect(wrapper.get('#new-password').attributes('aria-invalid')).toBe('false')
    await vi.waitFor(() => expect(wrapper.text()).not.toContain('Too short'))
  })
})
