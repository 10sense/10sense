import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { recordToasts } from '@/tests/toasts'
import { useConnectionStore } from '@/features/app/stores/connectionStore'
import { useInstancePollerStore } from '@/features/power/stores/instancePoller'
import { useRestoreStore } from '../../../stores/backup/restore'
import RestoreCard from '../RestoreCard.vue'

// Nothing here may reach a firewall: a restore replaces its configuration.
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), recheck: vi.fn() }))

enableAutoUnmount(afterEach)

const RESTORE = '/tensense/backup/restore'
const saved = { result: 'saved', finished: '1', interface_mismatch: '0', rebooting: '1' }

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ areas: { 'cert,ca,crl': { value: 'Certificates', selected: 0 } } })
  vi.mocked(postJson).mockReset().mockResolvedValue(saved)
  // The firewall does not come back, unless a test says so.
  vi.spyOn(useInstancePollerStore(), 'waitForInstance').mockReturnValue(new Promise(() => {}))
})

async function mountCard() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(RestoreCard, {
    attachTo: document.body,
    global: { plugins: [router], stubs: { transition: false } },
  })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountCard>>

const upload = () => new File(['<opnsense/>'], 'config.xml', { type: 'text/xml' })

async function choose(wrapper: Wrapper) {
  const input = wrapper.get<HTMLInputElement>('#restore-file')
  Object.defineProperty(input.element, 'files', { value: [upload()], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

const button = (wrapper: Wrapper) =>
  wrapper.findAll('button').find((b) => b.text() === 'Restore configuration')!

/** Presses the button and then the one of the confirmation, which is in <body>. */
async function restore(wrapper: Wrapper) {
  await button(wrapper).trigger('click')
  const body = new DOMWrapper(document.body)
  await vi.waitFor(() =>
    expect(body.findAll('button').some((b) => b.text() === 'Restore')).toBe(true)
  )
  await body
    .findAll('button')
    .find((b) => b.text() === 'Restore')!
    .trigger('click')
  await flushPromises()
}

const checked = (wrapper: Wrapper, id: string) =>
  wrapper.get<HTMLInputElement>(`#${id}`).element.checked

describe('RestoreCard', () => {
  it('starts as the legacy form does, and needs a file', async () => {
    const wrapper = await mountCard()
    expect(checked(wrapper, 'restore-reboot')).toBe(true)
    expect(checked(wrapper, 'restore-keep-console')).toBe(true)
    expect(checked(wrapper, 'restore-flush-history')).toBe(true)
    expect(checked(wrapper, 'restore-encrypted')).toBe(false)
    expect(wrapper.find('#restore-password').exists()).toBe(false)
    expect(wrapper.text()).toContain('All areas are restored (recommended).')
    expect(button(wrapper).element.disabled).toBe(true)
  })

  it('warns about a partial restore, and then keeps the history', async () => {
    const wrapper = await mountCard()
    useRestoreStore().areas = ['cert,ca,crl']
    await flushPromises()
    expect(wrapper.text()).toContain('may cause loss of configuration integrity')
    expect(checked(wrapper, 'restore-flush-history')).toBe(false)
  })

  it('sends nothing until confirmed', async () => {
    const wrapper = await mountCard()
    await choose(wrapper)
    await button(wrapper).trigger('click')
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('sends the file and the choices, and says that the firewall reboots', async () => {
    const wrapper = await mountCard()
    await choose(wrapper)
    await wrapper.get('#restore-keep-console').setValue(false)
    await restore(wrapper)
    await vi.waitFor(() => expect(postJson).toHaveBeenCalled())
    await flushPromises()
    expect(vi.mocked(postJson).mock.calls[0]!.slice(0, 2)).toEqual([
      RESTORE,
      {
        restore: {
          content: '<opnsense/>',
          password: '',
          areas: '',
          reboot: '1',
          keep_console: '0',
          flush_history: '1',
        },
      },
    ])
    expect(wrapper.text()).toContain('The configuration has been restored.')
    expect(wrapper.text()).toContain('The system is rebooting now.')
  })

  it('expects the firewall down while it reboots, until it answers again', async () => {
    let comeBack!: () => void
    vi.mocked(useInstancePollerStore().waitForInstance).mockReturnValue(
      new Promise<void>((resolve) => (comeBack = resolve))
    )
    const connection = useConnectionStore()
    const wrapper = await mountCard()
    await choose(wrapper)
    expect(connection.downtimeExpected).toBe(false)

    await restore(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('The system is rebooting now.'))
    // The card tells of the reboot, not the connection-lost dialog.
    expect(connection.downtimeExpected).toBe(true)

    comeBack()
    await flushPromises()
    expect(connection.downtimeExpected).toBe(false)
  })

  it('expects no downtime when missing interfaces held the reboot back', async () => {
    vi.mocked(postJson).mockResolvedValue({ ...saved, interface_mismatch: '1', rebooting: '0' })
    const connection = useConnectionStore()
    const wrapper = await mountCard()
    await choose(wrapper)
    await restore(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Postponing reboot.'))
    expect(connection.downtimeExpected).toBe(false)
    expect(useInstancePollerStore().waitForInstance).not.toHaveBeenCalled()
  })

  it('says that missing interfaces held the reboot back', async () => {
    vi.mocked(postJson).mockResolvedValue({ ...saved, interface_mismatch: '1', rebooting: '0' })
    const wrapper = await mountCard()
    await choose(wrapper)
    await restore(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Postponing reboot.'))
    expect(wrapper.text()).toContain('Interfaces do not seem to match')
    expect(wrapper.text()).not.toContain('rebooting now')
  })

  it('asks for the password when the firewall finds the file encrypted', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'restore.password': 'You must supply the password for decryption.' },
    })
    const wrapper = await mountCard()
    await choose(wrapper)
    await restore(wrapper)
    await vi.waitFor(() =>
      expect(wrapper.find('#restore-password-error').text()).toBe(
        'You must supply the password for decryption.'
      )
    )
  })

  const answered = (status: number) =>
    new AxiosError(String(status), undefined, undefined, undefined, {
      status,
      statusText: '',
      headers: {},
      data: { errorMessage: 'Endpoint not found' },
      config: { headers: new AxiosHeaders() },
    })

  it('says itself that the plugin is missing, without a toast', async () => {
    vi.mocked(getJson).mockRejectedValue(answered(404))
    const { errors } = recordToasts()
    const wrapper = await mountCard()
    expect(wrapper.text()).toContain('OPNsense has no API for this yet')
    expect(errors()).toEqual([])
  })

  it('reports any other failure to load with a toast', async () => {
    vi.mocked(getJson).mockRejectedValue(answered(500))
    const { errors } = recordToasts()
    await mountCard()
    expect(errors()).toHaveLength(1)
  })

  it('does not say that it failed when no answer came', async () => {
    vi.mocked(postJson).mockRejectedValue(new AxiosError('timeout'))
    const wrapper = await mountCard()
    await choose(wrapper)
    await restore(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('did not confirm the restore'))
  })
})
