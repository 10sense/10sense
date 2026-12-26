import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { downloadFile, postDownload } from '@/lib/download'
import { verified } from '@/tests/saveButton'
import BackupsView from '../BackupsView.vue'

// Nothing here may reach a firewall: factory_defaults wipes it.
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  downloadFile: vi.fn(),
  postDownload: vi.fn(),
}))

enableAutoUnmount(afterEach)

const FACTORY = '/core/defaults/factory_defaults'

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/backup/backups')
  const wrapper = mount(BackupsView, {
    attachTo: document.body,
    // The dialog opens and closes in the hooks of the real transition.
    global: { plugins: [router], stubs: { transition: false } },
  })
  await flushPromises()
  return wrapper
}

// The dialog is teleported to <body>.
const body = new DOMWrapper(document.body)
const dialog = () => body.find('[role=dialog]')
const field = () => dialog().get<HTMLInputElement>('input')
const dialogButton = (name: string) => {
  const found = dialog()
    .findAll<HTMLButtonElement>('button')
    .find((b) => (b.attributes('aria-label') ?? b.text()).includes(name))
  if (!found) throw new Error(`No button "${name}"`)
  return found
}
const factoryCalls = () => vi.mocked(postJson).mock.calls.filter(([path]) => path === FACTORY)
/** The next reset gets this answer; the retention form's checks keep theirs. */
function answerFactoryOnce(answer: () => Promise<unknown>) {
  const usual = vi.mocked(postJson).getMockImplementation()!
  let answered = false
  vi.mocked(postJson).mockImplementation((path, ...rest) => {
    if (path !== FACTORY || answered) return usual(path, ...rest)
    answered = true
    return answer()
  })
}

const SETTINGS = '/tensense/settings/get'
beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path === SETTINGS) return { settings: { backup: { backups: { count: '60' } } } }
      if (path === '/tensense/backup/areas') return { areas: {} }
      return { default_ip: '192.168.1.1' }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
  vi.mocked(downloadFile).mockReset().mockResolvedValue(undefined)
  vi.mocked(postDownload).mockReset().mockResolvedValue(undefined)
})

async function openDialog(wrapper: Awaited<ReturnType<typeof mountView>>) {
  const button = wrapper.findAll('button').find((b) => b.text() === 'Reset to factory defaults')!
  await button.trigger('click')
  await vi.waitFor(() => expect(dialog().isVisible()).toBe(true))
}

describe('BackupsView', () => {
  it('shows the four cards in the order of the mock', async () => {
    const wrapper = await mountView()
    expect(wrapper.findAll('.section-card > h2').map((h) => h.text())).toEqual([
      'Download backup',
      'Restore',
      'Retention',
      'Factory defaults',
    ])
  })

  it('loads and saves the number of backups through the plugin', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === SETTINGS
        ? { settings: { backup: { backups: { count: '60' } } } }
        : { default_ip: '192.168.1.1' }
    )
    vi.mocked(postJson).mockImplementation(async (path) =>
      path === '/tensense/settings/set' ? { result: 'saved' } : { status: 'ok' }
    )
    const wrapper = await mountView()
    const count = wrapper.get<HTMLInputElement>('#backup-count')
    expect(count.element.value).toBe('60')
    await count.setValue('90')
    await verified()
    await count.element.closest('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/tensense/settings/set', {
      settings: { backup: { backups: { count: '90' } } },
    })
  })
})

describe('BackupsView: download through the plugin', () => {
  const DOWNLOAD = '/tensense/backup/download'
  const press = async (wrapper: Awaited<ReturnType<typeof mountView>>) => {
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Download configuration')!
      .trigger('click')
    await flushPromises()
  }

  it('sends the options', async () => {
    const wrapper = await mountView()
    await wrapper.get('#backup-rrd').setValue(false)
    await wrapper.get('#backup-encrypt').setValue(true)
    await wrapper.get('#backup-password').setValue('secret')
    await wrapper.get('#backup-confirmation').setValue('secret')
    await press(wrapper)
    expect(vi.mocked(postDownload).mock.calls[0]!.slice(0, 2)).toEqual([
      DOWNLOAD,
      { download: { rrd: '1', password: 'secret' } },
    ])
    expect(downloadFile).not.toHaveBeenCalled()
    expect(wrapper.get<HTMLInputElement>('#backup-password').element.value).toBe('')
  })

  it('sends nothing without a confirmed password', async () => {
    const wrapper = await mountView()
    await wrapper.get('#backup-encrypt').setValue(true)
    await press(wrapper)
    expect(wrapper.text()).toContain('You must supply and confirm the password')
    await wrapper.get('#backup-password').setValue('secret')
    await wrapper.get('#backup-confirmation').setValue('secre')
    await press(wrapper)
    expect(wrapper.text()).toContain('The passwords do not match.')
    expect(postDownload).not.toHaveBeenCalled()
  })

  it('says why the firewall sent no file', async () => {
    vi.mocked(postDownload).mockResolvedValue({
      result: 'failed',
      message: 'The RRD data could not be exported.',
    })
    const wrapper = await mountView()
    await press(wrapper)
    expect(wrapper.text()).toContain('The RRD data could not be exported.')
  })
})

describe('BackupsView: factory defaults', () => {
  it('says what the reset does, with the address the firewall reported', async () => {
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('The LAN IP address will be reset to 192.168.1.1.')
  })

  it('leaves the address out when the firewall did not say, and still offers the reset', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('The LAN IP address')
    await openDialog(wrapper)
  })

  it('sends nothing when the dialog opens', async () => {
    const wrapper = await mountView()
    await openDialog(wrapper)
    expect(dialog().text()).toContain('Reset to factory defaults?')
    expect(dialog().text()).toContain('This cannot be undone.')
    expect(field().element.labels?.[0]?.textContent).toBe('Type "RESET" to confirm')
    expect(factoryCalls()).toHaveLength(0)
  })

  it.each(['', 'RESE', 'reset', 'RESET NOW'])('sends nothing for "%s"', async (typed) => {
    const wrapper = await mountView()
    await openDialog(wrapper)
    await field().setValue(typed)
    await dialogButton('Reset and shut down').trigger('click')
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(factoryCalls()).toHaveLength(0)
  })

  it('sends nothing on Enter in the empty field, nor on Cancel', async () => {
    const wrapper = await mountView()
    await openDialog(wrapper)
    await dialog().get('form').trigger('submit')
    await field().setValue('RESET')
    await dialogButton('Cancel').trigger('click')
    await vi.waitFor(() => expect(dialog().exists() && dialog().isVisible()).toBe(false))
    await flushPromises()
    expect(factoryCalls()).toHaveLength(0)
  })

  it('sends exactly one POST once the word is typed and confirmed, then says what comes next', async () => {
    const wrapper = await mountView()
    await openDialog(wrapper)
    await field().setValue('RESET')
    const confirm = dialogButton('Reset and shut down')
    await confirm.trigger('click')
    await confirm.trigger('click')
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(factoryCalls()).toEqual([[FACTORY]])
    await vi.waitFor(() => expect(dialog().exists() && dialog().isVisible()).toBe(false))
    expect(wrapper.text()).toContain(
      'The firewall answered that it will reset its configuration and shut down. This page will stop answering.'
    )
    const button = wrapper.findAll('button').find((b) => b.text() === 'Reset to factory defaults')!
    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    await flushPromises()
    expect(dialog().exists() && dialog().isVisible()).toBe(false)
  })

  it('keeps the dialog open with the reason when the firewall refuses, and asks again on retry', async () => {
    answerFactoryOnce(async () => ({ status: 'failed' }))
    const wrapper = await mountView()
    await openDialog(wrapper)
    await field().setValue('RESET')
    await dialog().get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(dialog().get('[role=alert]').text()).toBe('Could not reset the firewall.')
    )
    expect(dialog().isVisible()).toBe(true)
    expect(wrapper.text()).not.toContain('shut down. This page')
    // The word has to be typed again.
    expect(field().element.value).toBe('')
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(factoryCalls()).toHaveLength(1)
    await field().setValue('RESET')
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(factoryCalls()).toHaveLength(2)
  })

  it('does not say the reset failed when no answer came, and needs the word again', async () => {
    answerFactoryOnce(async () => {
      throw new Error('timeout of 15000ms exceeded')
    })
    const wrapper = await mountView()
    await openDialog(wrapper)
    await field().setValue('RESET')
    await dialog().get('form').trigger('submit')
    await vi.waitFor(() => expect(dialog().get('[role=alert]').text()).toContain('did not confirm'))
    const text = dialog().get('[role=alert]').text()
    expect(text).toContain('may be resetting and shutting down')
    expect(text).not.toContain('Could not reset')
    expect(field().element.value).toBe('')
    expect(dialogButton('Reset and shut down').element.disabled).toBe(true)
    await dialog().get('form').trigger('submit')
    await flushPromises()
    expect(factoryCalls()).toHaveLength(1)
  })

  it('closes the dialog of a card that was mounted after the request began', async () => {
    let answer: (value: unknown) => void = () => {}
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const first = await mountView()
    await openDialog(first)
    await field().setValue('RESET')
    await dialog().get('form').trigger('submit')
    first.unmount()
    const second = await mountView()
    await openDialog(second)
    answer({ status: 'ok' })
    await vi.waitFor(() => expect(dialog().exists() && dialog().isVisible()).toBe(false))
    expect(factoryCalls()).toHaveLength(1)
  })

  it('shows no error from an earlier attempt when it is opened again', async () => {
    answerFactoryOnce(async () => ({ status: 'failed' }))
    const wrapper = await mountView()
    await openDialog(wrapper)
    await field().setValue('RESET')
    await dialog().get('form').trigger('submit')
    await vi.waitFor(() => expect(dialog().get('[role=alert]').text()).not.toBe(''))
    await dialogButton('Cancel').trigger('click')
    await vi.waitFor(() => expect(dialog().exists() && dialog().isVisible()).toBe(false))
    await openDialog(wrapper)
    expect(dialog().get('[role=alert]').text()).toBe('')
    expect(factoryCalls()).toHaveLength(1)
  })
})
