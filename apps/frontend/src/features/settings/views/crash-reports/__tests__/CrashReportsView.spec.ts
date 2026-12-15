import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { getJson, postJson } from '@/lib/api'
import CrashReportsView from '../CrashReportsView.vue'

// Nothing here may reach a firewall: submitting sends the report to the developers.
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

enableAutoUnmount(afterEach)

const SUBMIT = '/tensense/crash_reporter/submit'
const DISMISS = '/tensense/crash_reporter/dismiss'

const answer = (detected: '0' | '1', canSubmit: '0' | '1' = '1') => ({
  detected,
  can_submit: canSubmit,
  email: 'admin@example.com',
  report: [
    { title: 'System Information', content: 'OPNsense 26.7' },
    { title: 'PHP Errors', content: 'PHP Fatal error: <b>boom</b>' },
  ],
})

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(answer('1'))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/crash-reports')
  const wrapper = mount(CrashReportsView, {
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountView>>
const buttons = (wrapper: Wrapper) => wrapper.findAll('button').map((button) => button.text())
const press = async (wrapper: Wrapper, name: string) => {
  await wrapper
    .findAll('button')
    .find((button) => button.text() === name)!
    .trigger('click')
  await flushPromises()
}

describe('CrashReportsView', () => {
  it('shows a detected crash with its contents, as text', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('An issue was detected.')
    expect(buttons(wrapper)).toEqual(['Submit this report', 'Dismiss this report'])
    expect(wrapper.findAll('h2').map((h) => h.text())).toEqual(['System Information', 'PHP Errors'])
    expect(wrapper.text()).toContain('PHP Fatal error: <b>boom</b>')
    expect(wrapper.get<HTMLInputElement>('#crash-email').element.value).toBe('admin@example.com')
  })

  it('offers to report an issue when none was detected, and then shows the form', async () => {
    vi.mocked(getJson).mockResolvedValue(answer('0'))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No issues were detected.')
    expect(buttons(wrapper)).toEqual(['Report an issue'])
    expect(wrapper.find('#crash-email').exists()).toBe(false)
    await press(wrapper, 'Report an issue')
    expect(wrapper.find('#crash-description').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('An issue was detected.')
  })

  it('sends the contact details, then thanks the user', async () => {
    const wrapper = await mountView()
    await wrapper.get('#crash-description').setValue('It broke.')
    vi.mocked(getJson).mockResolvedValue(answer('0'))
    await press(wrapper, 'Submit this report')
    expect(vi.mocked(postJson).mock.calls[0]!.slice(0, 2)).toEqual([
      SUBMIT,
      { crash_report: { email: 'admin@example.com', description: 'It broke.' } },
    ])
    expect(wrapper.text()).toContain('Thank you for submitting this crash report.')
  })

  it('keeps the report and says why when it was not sent', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'failed', message: 'No route to host.' })
    const wrapper = await mountView()
    await press(wrapper, 'Submit this report')
    expect(wrapper.text()).toContain('Could not submit the crash report. No route to host.')
    expect(buttons(wrapper)).toContain('Submit this report')
  })

  it('puts the messages of the firewall on the fields', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'crash_report.description': 'Please describe it.' },
    })
    const wrapper = await mountView()
    await press(wrapper, 'Submit this report')
    expect(wrapper.get('#crash-description-error').text()).toBe('Please describe it.')
  })

  it('dismisses the report', async () => {
    const wrapper = await mountView()
    vi.mocked(getJson).mockResolvedValue(answer('0'))
    await press(wrapper, 'Dismiss this report')
    expect(vi.mocked(postJson).mock.calls[0]![0]).toBe(DISMISS)
    expect(wrapper.text()).toContain('Please consider submitting a crash report')
  })

  it('cannot send from a development deployment', async () => {
    vi.mocked(getJson).mockResolvedValue(answer('1', '0'))
    const wrapper = await mountView()
    expect(wrapper.text()).toContain(
      'Crash reports cannot be sent while the deployment type is Development.'
    )
    expect(buttons(wrapper)).toEqual(['Dismiss this report'])
    expect(wrapper.find('#crash-email').exists()).toBe(false)
  })
})
