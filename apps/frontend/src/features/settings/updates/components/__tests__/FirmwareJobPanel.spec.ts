import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { msg } from '@shared/i18n/message'
import { useConnectionStore } from '@/features/app/stores/connectionStore'
import { useFirmwareJobStore } from '../../stores/job'
import FirmwareJobPanel from '../FirmwareJobPanel.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/clipboard', () => ({ copyText: vi.fn() }))
// After hooks run in reverse: this one is registered first so that it runs last,
// when the wrappers are already unmounted and have cleared their (fake) timers.
afterEach(() => vi.useRealTimers())
enableAutoUnmount(afterEach)

const before = '***GOT REQUEST TO CHECK***\nat 09:00\n***DONE***'
const header = '***GOT REQUEST TO INSTALL***\nat 10:00'
let log: string
let state: string

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  log = before
  state = 'ready'
  vi.mocked(getJson).mockImplementation((path) => {
    if (path === '/core/firmware/running') return Promise.resolve({ status: state })
    const status = /\*\*\*(DONE|REBOOT)\*\*\*/.exec(log)?.[1]?.toLowerCase()
    return Promise.resolve({ status: status ?? 'running', log })
  })
  vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
  vi.mocked(copyText).mockReset()
})

const poll = () => vi.advanceTimersByTimeAsync(5000)

async function open() {
  const wrapper = mount(FirmwareJobPanel)
  await flushPromises()
  return { wrapper, job: useFirmwareJobStore() }
}

async function installing(output = '') {
  const opened = await open()
  void opened.job.start('install', 'os-x')
  await flushPromises()
  log = header + output
  await poll()
  return opened
}

describe('FirmwareJobPanel', () => {
  it('keeps the connection-lost dialog away while a job runs, unless the firewall stays away', async () => {
    const connection = useConnectionStore()
    const { job } = await installing()
    expect(connection.downtimeExpected).toBe(true)
    job.silentPolls = 5
    await flushPromises()
    expect(connection.downtimeExpected).toBe(false)
    job.status = 'rebooting'
    await flushPromises()
    expect(connection.downtimeExpected).toBe(true)
    job.status = 'done'
    await flushPromises()
    expect(connection.downtimeExpected).toBe(false)
  })

  it('opens clean: a job that ended before the view is forgotten', async () => {
    const { job } = await installing('done\n***DONE***')
    await flushPromises()
    job.status = 'done'
    const again = mount(FirmwareJobPanel)
    await flushPromises()
    expect(job.status).toBe('idle')
    expect(job.log).toBe('')
    expect(again.get('section').classes()).toContain('d-sr-only')
  })

  it('keeps a job that runs when a view opens', async () => {
    const { job } = await installing('Fetching\n')
    const again = mount(FirmwareJobPanel)
    await flushPromises()
    expect(job.status).toBe('running')
    expect(again.get('pre').text()).toContain('Fetching')
  })

  it('has its live regions, and nothing else, before a job runs', async () => {
    const { wrapper } = await open()
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toBe('')
    expect(wrapper.find('section').attributes('aria-labelledby')).toBeUndefined()
    expect(wrapper.find('pre, button, h2').exists()).toBe(false)
  })

  it('shows the running job, named by its title', async () => {
    const { wrapper } = await open()
    const region = wrapper.get('[role="status"]').element
    void useFirmwareJobStore().start('install', 'os-x')
    await flushPromises()
    log = `${header}\n<b>working</b>`
    await poll()
    const title = wrapper.get('h2')
    expect(title.text()).toBe('Installing os-x')
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(title.attributes('id'))
    // The same element as before the job, so the change is announced.
    expect(wrapper.get('[role="status"]').element).toBe(region)
    expect(region.textContent).toContain(
      'Running. Other package actions are disabled until it finishes.'
    )
    const output = wrapper.get('pre')
    expect(output.attributes()).toMatchObject({ 'aria-label': 'Job output', tabindex: '0' })
    expect(output.text()).toContain('<b>working</b>')
    expect(output.find('b').exists()).toBe(false)
  })

  it('does not put the output in a live region', async () => {
    const { wrapper } = await installing()
    expect(wrapper.find('[role="status"] pre, [role="alert"] pre, [aria-live] pre').exists()).toBe(
      false
    )
  })

  it.each([
    ['***DONE***', 'The job has ended. Check the output for problems.'],
    ['***REBOOT***', 'The firewall is rebooting. This can take several minutes.'],
  ])('announces %s', async (marker, expected) => {
    const { wrapper } = await installing(`\n${marker}`)
    expect(wrapper.get('[role="status"]').text()).toBe(expected)
    expect(wrapper.get('[role="alert"]').text()).toBe('')
  })

  it('says nothing of a lost connection: the job goes on', async () => {
    const { wrapper } = await installing()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    for (let i = 0; i < 5; i++) await poll()
    expect(wrapper.text()).not.toContain('does not answer')
  })

  it('shows nothing once dismissed', async () => {
    const { wrapper } = await installing()
    await wrapper.setProps({ dismissed: true })
    expect(wrapper.get('section').classes()).toContain('d-sr-only')
  })

  it('shows nothing while the firewall does not answer whether a job runs', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const { wrapper } = await open()
    expect(wrapper.get('section').classes()).toContain('d-sr-only')
    expect(wrapper.text()).not.toContain('does not answer')
  })

  it('reports a failure as an alert, in a region that was there before', async () => {
    const { wrapper, job } = await open()
    const alert = wrapper.get('[role="alert"]').element
    vi.mocked(postJson).mockResolvedValue({ status: 'failure' })
    await job.start('install', 'os-x')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').element).toBe(alert)
    expect(alert.textContent?.trim()).toBe('The firewall did not start the job. Try again.')
    expect(wrapper.get('[role="status"]').text()).toBe('')
    expect(wrapper.find('pre, button').exists()).toBe(false)
  })

  it('copies the output and announces the result each time', async () => {
    const { wrapper } = await installing('\nline')
    vi.mocked(copyText).mockResolvedValue({ copied: true, message: msg('app.clipboard.copied') })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Copy output')
    expect(button.find('svg').exists()).toBe(true)
    // On the output itself, not below it.
    expect(button.element.parentElement).toBe(wrapper.get('pre').element.parentElement)
    const region = wrapper.get('[data-testid="copy-result"]')
    expect(region.attributes('role')).toBe('status')
    expect(region.text()).toBe('')
    await button.trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenCalledWith(`${header}\nline`)
    const said = region.text()
    expect(said).not.toBe('')

    // A second copy has to change the text, or it would not be announced.
    let answer: (result: Awaited<ReturnType<typeof copyText>>) => void = () => {}
    vi.mocked(copyText).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await button.trigger('click')
    expect(region.text()).toBe('')
    answer({ copied: true, message: msg('app.clipboard.copied') })
    await flushPromises()
    expect(region.text()).toBe(said)
  })

  it('when compact, leaves the title and the end of the job to screen readers', async () => {
    const wrapper = mount(FirmwareJobPanel, { props: { compact: true } })
    await flushPromises()
    void useFirmwareJobStore().start('install', 'os-x')
    await flushPromises()
    const starting = wrapper.get('[role="status"]')
    expect(starting.text()).toContain('Starting.')
    expect(starting.classes()).toContain('d-sr-only')
    log = header
    await poll()
    expect(wrapper.get('h2').classes()).toContain('d-sr-only')
    const status = wrapper.get('[role="status"]')
    expect(status.text()).toContain('Running.')
    expect(status.classes()).toContain('d-sr-only')
    expect(wrapper.find('.v-progress-circular').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Output shown here for diagnostic purposes.')
    expect(wrapper.get('section').classes()).not.toContain('border')
    log = `${header}\n***DONE***`
    await poll()
    expect(status.text()).toBe('The job has ended. Check the output for problems.')
    expect(status.classes()).toContain('d-sr-only')
  })

  it('follows the job only while it is on the page', async () => {
    const { wrapper } = await installing()
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
