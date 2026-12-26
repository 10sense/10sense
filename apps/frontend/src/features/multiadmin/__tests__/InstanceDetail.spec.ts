import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mdiCheck, mdiClose } from '@mdi/js'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, type AxiosResponse } from 'axios'
import {
  createInstance,
  deleteInstance,
  instanceStatus,
  listInstances,
  testConnection,
  updateInstance,
} from '@/lib/multiadminApi'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
import { bus } from '@/lib/bus'
import { isHeld } from '@/tests/saveButton'
import InstanceEditor from '../components/InstanceEditor.vue'

vi.mock('@/lib/multiadminApi', () => ({
  listInstances: vi.fn(),
  createInstance: vi.fn(),
  updateInstance: vi.fn(),
  deleteInstance: vi.fn(),
  instanceStatus: vi.fn(),
  testConnection: vi.fn(),
}))

const fw01 = { id: 'a', name: 'fw01', url: 'https://10.0.0.1', enabled: true }
const fw02 = { id: 'b', name: 'fw02', url: 'https://10.0.0.2', enabled: true }

const refusal = (status: number, data: object) =>
  new AxiosError('refused', undefined, undefined, null, { status, data } as AxiosResponse)

let wrapper: VueWrapper | undefined

async function drawer(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `/multiadmin/edit/${id}` : '/multiadmin/create')
  const pinia = createPinia()
  setActivePinia(pinia)
  const mounted = mount(InstanceEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  wrapper = mounted
  await flushPromises()
  return { wrapper: mounted, router }
}

const $ = <T extends Element = HTMLInputElement>(selector: string) =>
  document.body.querySelector<T>(selector)
const text = () => document.body.textContent ?? ''

async function fill(id: string, value: string) {
  const input = $(`#${id}`)!
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function choose(value: 'keep' | 'login' | 'key') {
  $(`input[type=radio][value=${value}]`)!.click()
  await flushPromises()
}

const button = (label: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!

async function click(label: string) {
  button(label).click()
  await flushPromises()
}

/** A new instance with a pasted key that passed the connection test. */
async function readyToSave() {
  await choose('key')
  await fill('instance-url', 'https://10.0.0.1')
  await fill('instance-name', 'fw01')
  await fill('instance-key-file', keyFile())
  await click('Test connection')
}

const keyFile = (secret = 'S') => `key=K\nsecret=${secret}\n`

async function fillLogin(password = 'pw') {
  await fill('instance-url', 'https://10.0.0.1')
  await fill('instance-username', 'root')
  await fill('instance-password', password)
}

const alert = () => $<HTMLElement>('form [role=alert]:not([style*="display: none"])')?.textContent

async function submit() {
  $<HTMLFormElement>('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  vi.resetAllMocks()
  document.body.innerHTML = ''
  vi.mocked(listInstances).mockResolvedValue([fw01, fw02])
  vi.mocked(instanceStatus).mockResolvedValue({ status: 'online' })
  vi.mocked(createInstance).mockResolvedValue(fw01)
  vi.mocked(updateInstance).mockResolvedValue(fw01)
  vi.mocked(testConnection).mockResolvedValue()
})
afterEach(() => wrapper?.unmount())

describe('unsaved edits', () => {
  it.each([undefined, 'a'])('counts a pasted key until it is cleared (id: %s)', async (id) => {
    const { wrapper } = await drawer(id)
    const dirty = () => hasUnsavedChanges(wrapper)
    expect(dirty()).toBe(false)
    await choose('key')
    await fill('instance-key-file', 'key=K')
    expect(dirty()).toBe(true)
    await fill('instance-key-file', '')
    await choose(id ? 'keep' : 'login')
    expect(dirty()).toBe(false)
  })
})

describe('adding', () => {
  it('login fields by default, key fields after switching', async () => {
    await drawer()
    expect(text()).toContain('New instance')
    expect($('input[type=radio][value=keep]')).toBeNull()
    expect($('input[type=radio][value=login]')?.checked).toBe(true)
    expect($('#instance-username')).not.toBeNull()
    expect($('#instance-password')?.type).toBe('password')
    expect($('#instance-key-file')).toBeNull()

    await choose('key')
    expect($('#instance-username')).toBeNull()
    expect($('#instance-key-file')?.tagName).toBe('TEXTAREA')
    expect($('#instance-key-file')?.getAttribute('spellcheck')).toBe('false')
  })

  it('asks for the URL before the name', async () => {
    await drawer()
    expect(
      $('#instance-url')!.compareDocumentPosition($('#instance-name')!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('fills the name from the URL, port included, as it is typed', async () => {
    await drawer()
    await fill('instance-url', 'https://fw')
    expect($('#instance-name')?.value).toBe('fw')
    await fill('instance-url', 'https://')
    await fill('instance-url', 'https://fw.example.org:8443/')
    expect($('#instance-name')?.value).toBe('fw.example.org:8443')
  })

  it('leaves a name the user typed alone', async () => {
    await drawer()
    await fill('instance-name', 'office')
    await fill('instance-url', 'https://10.0.0.1')
    expect($('#instance-name')?.value).toBe('office')
  })

  it('tests a login, and issues the key only on Save', async () => {
    const { router } = await drawer()
    await fillLogin()
    expect(button('Issue key')).toBeUndefined()
    await click('Test connection')
    const credentials = { kind: 'login', username: 'root', password: 'pw' }
    expect(testConnection).toHaveBeenCalledWith({ url: 'https://10.0.0.1', credentials })
    expect(createInstance).not.toHaveBeenCalled()
    expect($('input[type=radio][value=login]')?.checked).toBe(true)
    expect($('input[type=radio][value=keep]')).toBeNull()

    await submit()
    expect(createInstance).toHaveBeenCalledWith({
      name: '10.0.0.1',
      url: 'https://10.0.0.1',
      enabled: true,
      credentials,
    })
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })

  it('Test connection waits for a URL, a name and credentials', async () => {
    await drawer()
    await fill('instance-url', 'https://10.0.0.1')
    await fill('instance-username', 'root')
    expect(button('Test connection').disabled).toBe(true)
    await fill('instance-password', 'pw')
    expect(button('Test connection').disabled).toBe(false)
    await choose('key')
    await fill('instance-key-file', 'key=K')
    expect(button('Test connection').disabled).toBe(true)
    await fill('instance-key-file', keyFile())
    expect(button('Test connection').disabled).toBe(false)
    await fill('instance-name', '')
    expect(button('Test connection').disabled).toBe(true)
  })

  it('Save waits for a passing test, and again after the key or URL changes', async () => {
    await drawer()
    expect(isHeld()).toBe(true)
    await readyToSave()
    expect(isHeld()).toBe(false)
    await fill('instance-key-file', keyFile('other'))
    expect(isHeld()).toBe(true)
    expect(text()).not.toContain('Connection successful.')
    await submit()
    expect(createInstance).not.toHaveBeenCalled()
    await click('Test connection')
    await fill('instance-url', 'https://10.0.0.9')
    expect(isHeld()).toBe(true)
  })

  it('keeps Save disabled when the test fails, and says why', async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(422, { code: 'key_rejected', errorMessage: 'x' })
    )
    await drawer()
    await readyToSave()
    await vi.waitFor(() => expect(alert()).toContain('The firewall rejected the API key.'))
    expect(isHeld()).toBe(true)
  })

  it('shows name_taken under Name', async () => {
    vi.mocked(createInstance).mockRejectedValue(
      refusal(409, { code: 'name_taken', field: 'name', errorMessage: 'x' })
    )
    await drawer()
    await readyToSave()
    await submit()
    expect($('#instance-name')?.getAttribute('aria-invalid')).toBe('true')
    expect($<HTMLElement>('#instance-name-error')?.textContent).toContain(
      'This name is already in use.'
    )
  })

  it('shows invalid_credentials in the alert and keeps the fields', async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(422, { code: 'invalid_credentials', errorMessage: 'x' })
    )
    await drawer()
    await fillLogin('wrong')
    await click('Test connection')
    await vi.waitFor(() =>
      expect(alert()).toContain('The firewall rejected the username or password.')
    )
    expect($('#instance-password')?.value).toBe('wrong')
    expect(isHeld()).toBe(true)
  })

  it("quotes the firewall's explanation", async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(422, { code: 'login_rejected', detail: 'DNS Rebind attack', errorMessage: 'x' })
    )
    await drawer()
    await fillLogin()
    await click('Test connection')
    expect(text()).toContain('DNS Rebind attack')
  })

  it('calls the pasted-key option Enter a key', async () => {
    await drawer()
    expect(text()).toContain('Enter a key')
    expect(text()).not.toContain('Use an existing key')
  })
})

describe('pasting a key file', () => {
  const field = () => $<HTMLTextAreaElement>('#instance-key-file')!
  const error = () => $<HTMLElement>('#instance-key-file-error')?.textContent?.trim() ?? ''

  it('sends the key and secret from the file', async () => {
    await drawer()
    await readyToSave()
    expect(testConnection).toHaveBeenCalledWith({
      url: 'https://10.0.0.1',
      credentials: { kind: 'key', key: 'K', secret: 'S' },
    })
  })

  it('marks the field invalid when the text is not a key file', async () => {
    await drawer()
    await choose('key')
    expect(field().getAttribute('aria-invalid')).toBeNull()
    await fill('instance-key-file', 'hello')
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(field().getAttribute('aria-describedby')).toContain('instance-key-file-error')
    expect(error()).toContain('key=')

    await fill('instance-key-file', keyFile())
    expect(field().getAttribute('aria-invalid')).toBeNull()
    expect(error()).toBe('')
  })

  it("shows the backend's complaint about the key under the field", async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(400, { code: 'required', field: 'secret', errorMessage: 'x' })
    )
    await drawer()
    await readyToSave()
    expect(error()).toContain('This field is required.')
  })
})

describe('test result', () => {
  const testButton = () => button('Test connection')
  const live = () => $<HTMLElement>('fieldset [role=status]')!

  it('turns the button green with a checkmark, and tells screen readers only', async () => {
    await drawer()
    expect(testButton().classList).toContain('v-btn--variant-outlined')
    await readyToSave()
    expect(testButton().classList).toContain('bg-success')
    expect(testButton().querySelector(`path[d="${mdiCheck}"]`)).not.toBeNull()
    expect(live().textContent?.trim()).toBe('Connection successful.')
    expect(live().classList).toContain('d-sr-only')
  })

  it('turns the button to warning with an error icon when the test fails', async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(422, { code: 'key_rejected', errorMessage: 'x' })
    )
    await drawer()
    await readyToSave()
    expect(testButton().classList).toContain('bg-warning')
    expect(testButton().querySelector(`path[d="${mdiClose}"]`)).not.toBeNull()

    // The result no longer applies once the key is edited.
    await fill('instance-key-file', keyFile('other'))
    expect(testButton().classList).toContain('v-btn--variant-outlined')
    expect(testButton().querySelector('.v-icon')).toBeNull()
  })

  it.each(['invalid_credentials', 'key_rejected', 'login_rejected', 'password_change_required'])(
    'shows %s in the API key section',
    async (code) => {
      vi.mocked(testConnection).mockRejectedValue(refusal(422, { code, errorMessage: 'x' }))
      await drawer()
      await fillLogin()
      await click('Test connection')
      await vi.waitFor(() => {
        const shown = $<HTMLElement>('form [role=alert]:not([style*="display: none"])')
        expect(shown?.closest('fieldset')?.querySelector('#instance-username')).toBeTruthy()
      })
    }
  )

  it('keeps an unreachable firewall at the top of the form', async () => {
    vi.mocked(testConnection).mockRejectedValue(
      refusal(502, { code: 'firewall_unreachable', errorMessage: 'x' })
    )
    await drawer()
    await fillLogin()
    await click('Test connection')
    await vi.waitFor(() => expect(alert()).toContain('could not be reached'))
    expect($('form [role=alert]:not([style*="display: none"])')?.closest('fieldset')).toBeNull()
  })
})

describe('editing', () => {
  it('starts on Use existing key and shows no secret; saving omits credentials', async () => {
    await drawer('a')
    expect(text()).toContain('fw01')
    expect($('#instance-name')?.value).toBe('fw01')
    expect($('input[type=radio][value=keep]')?.checked).toBe(true)
    expect($('#instance-key-file')).toBeNull()

    await fill('instance-name', 'renamed')
    await submit()
    expect(updateInstance).toHaveBeenCalledWith('a', {
      name: 'renamed',
      url: 'https://10.0.0.1',
      enabled: true,
    })
  })

  it('renames or disables without a test, so an offline firewall can be edited', async () => {
    await drawer('a')
    await fill('instance-name', 'renamed')
    $('#instance-enabled')!.click()
    await flushPromises()
    expect(isHeld()).toBe(false)
    await submit()
    expect(testConnection).not.toHaveBeenCalled()
    expect(updateInstance).toHaveBeenCalledWith('a', {
      name: 'renamed',
      url: 'https://10.0.0.1',
      enabled: false,
    })
  })

  it('needs a test after the URL changes', async () => {
    await drawer('a')
    await fill('instance-url', 'https://10.0.0.9')
    expect(isHeld()).toBe(true)
    await click('Test connection')
    expect(testConnection).toHaveBeenCalledWith({ id: 'a', url: 'https://10.0.0.9' })
    expect(isHeld()).toBe(false)
  })

  it('needs a test after the key changes', async () => {
    await drawer('a')
    await choose('login')
    expect(isHeld()).toBe(true)
    await choose('key')
    await fill('instance-key-file', keyFile())
    expect(isHeld()).toBe(true)
    await click('Test connection')
    expect(isHeld()).toBe(false)
    await choose('keep')
    expect(isHeld()).toBe(false)
  })

  it('says so when the instance does not exist', async () => {
    await drawer('gone')
    expect(text()).toContain('This instance no longer exists.')
    expect($('form')).toBeNull()
  })

  it('ignores a late save after another record opens', async () => {
    let finish: (value: typeof fw01) => void = () => {}
    vi.mocked(updateInstance).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { wrapper, router } = await drawer('a')
    // An edit that keeps the name.
    $('#instance-enabled')!.click()
    await click('Test connection')
    await submit()
    expect(updateInstance).toHaveBeenCalledOnce()
    await router.push('/multiadmin/edit/b')
    await wrapper.setProps({ id: 'b' })
    await flushPromises()

    finish(fw01)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/multiadmin/edit/b')
    expect($('#instance-name')?.value).toBe('fw02')
    expect(text()).not.toContain('Saving…')
  })

  it('does not navigate when a save finishes after the drawer is gone', async () => {
    let finish: (value: typeof fw01) => void = () => {}
    vi.mocked(updateInstance).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { wrapper: mounted, router } = await drawer('a')
    // An edit that keeps the name.
    $('#instance-enabled')!.click()
    await click('Test connection')
    await submit()
    expect(updateInstance).toHaveBeenCalledOnce()
    mounted.unmount()
    wrapper = undefined
    const push = vi.spyOn(router, 'push')

    finish(fw01)
    await flushPromises()
    expect(push).not.toHaveBeenCalled()
  })

  it('reports a save that fails after the drawer is gone', async () => {
    let fail: (reason: unknown) => void = () => {}
    vi.mocked(updateInstance).mockReturnValue(new Promise((_, reject) => (fail = reject)))
    const notify = vi.fn()
    bus.on('notify', notify)
    const { wrapper: mounted } = await drawer('a')
    // An edit that keeps the name.
    $('#instance-enabled')!.click()
    await click('Test connection')
    await submit()
    mounted.unmount()
    wrapper = undefined

    fail(refusal(422, { code: 'key_orphaned', errorMessage: 'x' }))
    await flushPromises()
    expect(notify).toHaveBeenCalledWith({
      severity: 'danger',
      message: [
        { key: 'multiadmin.notify.save_failed', params: { name: 'fw01' } },
        { key: 'multiadmin.errors.key_orphaned', params: { detail: '' } },
      ],
    })
    bus.off('notify', notify)
  })

  it('remove: confirms, deletes and returns to the list', async () => {
    const { router } = await drawer('a')
    button('Remove instance').click()
    await new Promise((r) => setTimeout(r, 50))
    expect(deleteInstance).not.toHaveBeenCalled()
    button('Proceed').click()
    await flushPromises()
    expect(deleteInstance).toHaveBeenCalledWith('a')
    expect(router.currentRoute.value.path).toBe('/multiadmin')
  })
})
