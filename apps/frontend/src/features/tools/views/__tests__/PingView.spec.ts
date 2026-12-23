import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import PingView from '../PingView.vue'
import { modelValidator } from '@/features/app/validation/formValidator'
import { DiagnosticsPing } from '@shared/api/generated/rules/diagnostics'
import { pingFields } from '../../fields'

// The list tables read the route (the open record) and the router.
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))

// The store is mocked: this tests how the page presents what the store says.
const store = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('../../stores/toolsStore', () => ({ useToolsStore: () => store.current }))

const defaults = {
  'settings.hostname': '',
  'settings.fam': 'ipv4',
  'settings.source_address': '',
  'settings.packetsize': '',
  'settings.disable_frag': false,
  'settings.interval': '',
  'settings.description': '',
}
const job = (id: string, hostname: string, running: boolean) => ({
  id,
  running,
  hostname,
  source: '',
  description: '',
  sent: '3',
  received: '3',
  loss: '0',
  min: '1',
  avg: '1',
  max: '1',
  stddev: '0',
  lastError: '',
})

function makeStore() {
  const ping = reactive({
    defaults: null as unknown,
    options: { 'settings.fam': [{ value: 'ipv4', label: 'IPv4' }] },
    loadError: null as string | null,
    validations: {} as Record<string, string>,
    error: null as string | null,
    starting: false,
    validator: modelValidator(pingFields, DiagnosticsPing),
    busyIds: [] as string[],
    jobs: { rows: [] as unknown[], loading: false, error: null as string | null, load: vi.fn() },
    open: vi.fn(async () => {
      ping.defaults = defaults
    }),
    start: vi.fn(),
    startJob: vi.fn(),
    stopJob: vi.fn(),
    removeJob: vi.fn(),
  })
  return ping
}

let ping: ReturnType<typeof makeStore>
beforeEach(() => {
  document.body.innerHTML = ''
  ping = makeStore()
  store.current = { ping }
})
afterEach(() => vi.useRealTimers())

const mountPing = async () => {
  const wrapper = mount(PingView, {
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}
const button = (name: string) =>
  [...document.body.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === name || b.textContent?.trim() === name
  )!

describe('PingView', () => {
  it('starts a ping with the entered host', async () => {
    const wrapper = await mountPing()
    const host = document.body.querySelector<HTMLInputElement>('[id="ping-settings.hostname"]')!
    host.value = '192.0.2.1'
    host.dispatchEvent(new Event('input'))
    await flushPromises()
    button('Start').click()
    await flushPromises()
    expect(ping.start).toHaveBeenCalledTimes(1)
    expect(ping.start).toHaveBeenCalledWith(
      expect.objectContaining({ 'settings.hostname': '192.0.2.1' })
    )
    wrapper.unmount()
  })

  it('marks the host required and keeps Start disabled until it is valid', async () => {
    const wrapper = await mountPing()
    expect(
      document.body.querySelector('label[for="ping-settings.hostname"]')?.textContent
    ).toContain('*')
    expect((button('Start') as HTMLButtonElement).disabled).toBe(true)

    const host = document.body.querySelector<HTMLInputElement>('[id="ping-settings.hostname"]')!
    host.value = 'not a host!'
    host.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(host.getAttribute('aria-invalid')).toBe('true')
    expect((button('Start') as HTMLButtonElement).disabled).toBe(true)

    host.value = 'example.org'
    host.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(host.getAttribute('aria-invalid')).toBeNull()
    expect((button('Start') as HTMLButtonElement).disabled).toBe(false)
    wrapper.unmount()
  })

  it('shows the busy label and disables Start while starting', async () => {
    ping.starting = true
    const wrapper = await mountPing()
    const submit = document.body.querySelector<HTMLButtonElement>('button[type=submit]')!
    expect(submit.textContent).toContain('Starting…')
    expect(submit.disabled).toBe(true)
    wrapper.unmount()
  })

  it('reads the jobs again every two seconds while one runs, also in a hidden tab', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const wrapper = await mountPing()
    vi.advanceTimersByTime(4000)
    await flushPromises()
    expect(ping.jobs.load).toHaveBeenCalledOnce()

    ping.jobs.rows = [job('a', 'one.example', true)]
    await flushPromises()
    expect(ping.jobs.load).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(2000)
    await flushPromises()
    expect(ping.jobs.load).toHaveBeenCalledTimes(3)
    wrapper.unmount()
    hidden.mockRestore()
  })

  it('reads the jobs once when it opens with a running one', async () => {
    ping.jobs.rows = [job('a', 'one.example', true)]
    ping.jobs.load.mockImplementation(() => {
      ping.jobs.loading = true
    })
    const wrapper = await mountPing()
    expect(ping.jobs.load).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('disables the buttons of a busy job only, and acts on the others', async () => {
    ping.jobs.rows = [job('a', 'one.example', true), job('b', 'two.example', false)]
    ping.busyIds = ['a']
    const wrapper = await mountPing()

    expect((button('Stop ping of one.example') as HTMLButtonElement).disabled).toBe(true)
    expect((button('Remove ping of one.example') as HTMLButtonElement).disabled).toBe(true)
    const start = button('Start ping of two.example') as HTMLButtonElement
    expect(start.disabled).toBe(false)

    start.click()
    button('Remove ping of two.example').click()
    expect(ping.startJob).toHaveBeenCalledWith('b')
    expect(ping.removeJob).toHaveBeenCalledWith('b')
    expect(ping.stopJob).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
