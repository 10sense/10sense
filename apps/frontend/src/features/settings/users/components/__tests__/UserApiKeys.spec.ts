import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { copyText } from '@/lib/clipboard'
import { saveText } from '@/lib/download'
import { msg } from '@shared/i18n/message'
import { httpError } from '@/tests/apiErrors'
import { rendersAs } from '@/tests/messages'
import { recordToasts } from '@/tests/toasts'
import created from '@/tests/fixtures/settings/auth-user-add_api_key.handmade.json'
import { useApiKeysStore } from '../../stores/apiKeys'
import UserApiKeys from '../UserApiKeys.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/clipboard', () => ({ copyText: vi.fn() }))
vi.mock('@/lib/download', () => ({ saveText: vi.fn() }))

enableAutoUnmount(afterEach)

const warning = 'A new API key was created. Copy the secret now: it is not shown again.'
const bobKey = { username: 'bob', key: 'BOBKEY', id: btoa('BOBKEY') }
const aliceKey = { username: 'alice', key: 'ALICEKEY', id: btoa('ALICEKEY') }
const otherAliceKey = { username: 'alice', key: 'ALICEKEY2', id: btoa('ALICEKEY2') }

/** The keys on the firewall. */
let rows: object[]
let pinia: Pinia
const onSubmit = vi.fn((event: Event) => event.preventDefault())
const emit = vi.spyOn(bus, 'emit')

beforeEach(() => {
  rows = [bobKey, aliceKey]
  onSubmit.mockClear()
  emit.mockClear()
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async () => ({ rows }))
  vi.mocked(postJson).mockReset().mockResolvedValue(created)
  vi.mocked(copyText)
    .mockReset()
    .mockResolvedValue({ copied: true, message: msg('app.clipboard.copied') })
  vi.mocked(saveText).mockReset()
})

/** In a form, as in the user drawer. */
async function open() {
  const props = reactive({ uuid: 'u1', username: 'alice' })
  const form = defineComponent({
    components: { UserApiKeys },
    setup: () => ({ props, onSubmit }),
    template: '<form @submit="onSubmit"><UserApiKeys v-bind="props" /><button>Save</button></form>',
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: form }],
  })
  pinia = createPinia()
  const wrapper = mount(form, {
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { wrapper, props }
}

const buttons = (label: string) =>
  [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === label)
const button = (label: string) => buttons(label)[0]
const removeButtons = () => [
  ...document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove API key "]'),
]
const listed = () => [...document.querySelectorAll('.v-list-item')].map((i) => i.textContent)
async function click(element: HTMLElement | undefined) {
  element!.click()
  await flushPromises()
}
/** The input of a label. */
function input(label: string) {
  const found = [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === label)
  return document.getElementById(found?.htmlFor ?? '') as HTMLInputElement | null
}
async function create() {
  button('Create API key')!.focus()
  await click(button('Create API key'))
}
// The fields of a closed dialog stay, empty, while it fades out.
const isSecretShown = () => !!input('Secret')?.value
const state = () => JSON.stringify(pinia.state.value)

/** One toast, about a key whose secret was not shown. */
function expectAbandoned() {
  expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
    severity: 'warning',
    message: rendersAs(
      'An API key was created for user "alice", but its secret was not shown. You can remove the key on the API tab of that user.'
    ),
  })
}

describe('UserApiKeys', () => {
  it('shows the keys of the user only', async () => {
    await open()
    const list = document.querySelector('.v-list')!
    const label = document.getElementById(list.getAttribute('aria-labelledby')!)
    expect(label?.textContent?.trim()).toBe('API keys')
    expect(listed()).toEqual([expect.stringContaining('ALICEKEY')])
    expect(removeButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Remove API key ALICEKEY',
    ])
    expect(document.body.textContent).not.toContain('No API keys.')
    expect(button('Create API key')).toBeDefined()
    expect(isSecretShown()).toBe(false)
  })

  it('says that there is no key', async () => {
    rows = [bobKey]
    await open()
    expect(document.body.textContent).toContain('No API keys.')
    expect(removeButtons()).toHaveLength(0)
    expect(button('Create API key')).toBeDefined()
  })

  it('says in place that the keys were refused, without a toast', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValue(httpError(403))
    await open()
    expect(document.querySelector('[role=alert].v-alert')?.textContent).toContain(
      'Could not load the API keys. The API key lacks the privilege'
    )
    expect(document.body.textContent).not.toContain('No API keys.')
    expect(errors()).toEqual([])
  })

  it('reports another failed load as a toast, and does not say that there is no key', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValue(httpError(500))
    await open()
    expect(errors()).toEqual([expect.stringContaining('Could not load the API keys.')])
    expect(document.querySelector('[role=alert].v-alert')).toBeNull()
    expect(document.body.textContent).not.toContain('No API keys.')
    expect(document.body.textContent).not.toContain('Loading…')
    expect(button('Retry')).toBeUndefined()
  })

  describe('creation', () => {
    it('shows the key and secret, outside the store', async () => {
      await open()
      await create()
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/auth/user/add_api_key/{username}',
        {},
        { username: 'alice' }
      )
      expect(document.body.textContent).toContain(warning)
      for (const [label, value] of [
        ['Key', created.key],
        ['Secret', created.secret],
      ] as const) {
        expect(input(label)!.value).toBe(value)
        expect(input(label)!.readOnly).toBe(true)
        expect(input(label)!.autocomplete).toBe('off')
      }
      expect(state()).not.toContain(created.secret)
      expect(JSON.stringify(emit.mock.calls)).not.toContain(created.secret)
      expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(created.secret)
    })

    it('shows them in a dialog that only Done closes', async () => {
      await open()
      await create()
      const dialog = document.querySelector('[role=dialog]')!
      const description = document.getElementById(dialog.getAttribute('aria-describedby')!)
      expect(description?.textContent?.trim()).toBe(warning)
      expect(dialog.querySelector('button[aria-label="Close"]')).toBeNull()
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      )
      await click(document.querySelector<HTMLElement>('.v-overlay__scrim')!)
      expect(isSecretShown()).toBe(true)
      button('Done')!.click()
      await nextTick()
      // Still filled while the dialog fades out.
      expect(input('Secret')!.value).toBe(created.secret)
      await vi.waitFor(() => expect(isSecretShown()).toBe(false))
      expect(document.body.innerHTML).not.toContain(created.secret)
      await vi.waitFor(() => expect(document.activeElement).toBe(button('Create API key')))
    })

    it('never saves the user', async () => {
      await open()
      await create()
      // The dialog is outside the form.
      expect(input('Secret')!.closest('form')).toBeNull()
      for (const b of document.querySelectorAll('button:not(form > button)')) {
        expect((b as HTMLButtonElement).type).toBe('button')
        await click(b as HTMLElement)
      }
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it.each([
      ['Copy key', created.key],
      ['Copy secret', created.secret],
    ])('copies with "%s" and announces it', async (name, value) => {
      await open()
      await create()
      const status = [...document.querySelectorAll('[role=status]')]
      await click(document.querySelector<HTMLElement>(`button[aria-label="${name}"]`)!)
      expect(copyText).toHaveBeenCalledExactlyOnceWith(value)
      expect(status.map((s) => s.textContent).join()).toContain('Copied to the clipboard.')
    })

    it('announces that copying failed', async () => {
      vi.mocked(copyText).mockResolvedValue({ copied: false, message: msg('app.clipboard.failed') })
      await open()
      await create()
      const status = [...document.querySelectorAll('[role=status]')]
      await click(document.querySelector<HTMLElement>('button[aria-label="Copy secret"]')!)
      expect(status.map((s) => s.textContent).join()).toContain('Could not copy')
      expect(input('Secret')!.value).toBe(created.secret)
    })

    it('downloads the file that the firewall GUI would', async () => {
      await open()
      await create()
      await click(button('Download'))
      expect(saveText).toHaveBeenCalledExactlyOnceWith(
        `key=${created.key}\nsecret=${created.secret}\n`,
        'fw01.example.test_alice_apikey.txt'
      )
    })

    it('says why there is no key', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
      await open()
      await create()
      expect(document.querySelector('[role=alert]')?.textContent).toContain(
        'Could not create an API key.'
      )
      expect(isSecretShown()).toBe(false)
      expect(button('Create API key')).toBe(document.activeElement)
    })

    it('forgets the secret when the drawer closes', async () => {
      const { wrapper } = await open()
      await create()
      wrapper.unmount()
      expect(document.body.innerHTML).not.toContain(created.secret)
      expect(state()).not.toContain(created.secret)
      await open()
      expect(isSecretShown()).toBe(false)
    })

    it('forgets the secret when the user changes', async () => {
      const { props } = await open()
      await create()
      Object.assign(props, { uuid: 'u2', username: 'bob' })
      await flushPromises()
      await vi.waitFor(() => expect(isSecretShown()).toBe(false))
      // The keys of the last user fade out.
      await vi.waitFor(() => expect(listed()).toEqual([expect.stringContaining('BOBKEY')]))
      Object.assign(props, { uuid: 'u1', username: 'alice' })
      await flushPromises()
      expect(isSecretShown()).toBe(false)
    })

    it('does not show the secret to the next user when it comes late', async () => {
      const { props } = await open()
      let answer!: (value: unknown) => void
      vi.mocked(postJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      await create()
      Object.assign(props, { uuid: 'u2', username: 'bob' })
      await flushPromises()
      answer(created)
      await flushPromises()
      expect(isSecretShown()).toBe(false)
      expectAbandoned()
    })

    it('drops a secret that comes after the drawer closed, and says that there is a key', async () => {
      const { wrapper } = await open()
      let answer!: (value: unknown) => void
      vi.mocked(postJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      await create()
      wrapper.unmount()
      answer(created)
      await flushPromises()
      expect(document.body.innerHTML).not.toContain(created.secret)
      expect(state()).not.toContain(created.secret)
      expectAbandoned()
    })
  })

  // Opening the confirmation is slow on a busy machine.
  describe('removal', { timeout: 15_000 }, () => {
    /** Opens the confirmation of the `index`th key. */
    async function ask(index = 0) {
      const trigger = removeButtons()[index]!
      trigger.click()
      await vi.waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('true'), {
        timeout: 4000,
      })
    }

    it('removes nothing until confirmed', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      rows = [aliceKey, otherAliceKey]
      await open()
      await ask(1)
      expect(document.body.textContent).toContain('Remove this API key?')
      expect(document.body.textContent).toContain(
        'Scripts and tools that use it can no longer reach the firewall. This cannot be undone.'
      )
      expect(postJson).not.toHaveBeenCalled()
      rows = [aliceKey]
      await click(button('Proceed'))
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/auth/user/del_api_key/{id}',
        {},
        { id: otherAliceKey.id }
      )
      await vi.waitFor(() => expect(listed()).toEqual([expect.not.stringContaining('ALICEKEY2')]))
    })

    it('moves the focus on when the button goes', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      await open()
      await ask()
      rows = []
      await click(button('Proceed'))
      await vi.waitFor(() => expect(removeButtons()).toHaveLength(0))
      await vi.waitFor(() => expect(document.activeElement).toBe(button('Create API key')))
    })

    it('removes nothing when cancelled', async () => {
      await open()
      await ask()
      await click(button('Cancel'))
      expect(postJson).not.toHaveBeenCalled()
    })

    it('removes the key it asked about, whatever a reload brings meanwhile', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      await open()
      await ask()
      rows = [otherAliceKey, aliceKey]
      await useApiKeysStore(pinia).list.load()
      await flushPromises()
      expect(removeButtons()).toHaveLength(2)
      await click(button('Proceed'))
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/auth/user/del_api_key/{id}',
        {},
        { id: aliceKey.id }
      )
    })

    it('asks no more about a key that a reload finds gone', async () => {
      await open()
      await ask()
      rows = [otherAliceKey]
      await useApiKeysStore(pinia).list.load()
      await flushPromises()
      expect(document.body.textContent).not.toContain('Remove this API key?')
      expect(button('Proceed')).toBeUndefined()
      expect(postJson).not.toHaveBeenCalled()
    })

    it('says that it failed, and keeps the key', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
      await open()
      await ask()
      await click(button('Proceed'))
      const alerts = [...document.querySelectorAll('[role=alert]')].map((a) => a.textContent)
      expect(alerts.join()).toContain('Could not remove the API key.')
      expect(document.body.textContent).toContain('ALICEKEY')
    })
  })
})
