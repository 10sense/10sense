import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { copyText } from '@/lib/clipboard'
import { saveText } from '@/lib/download'
import { msg } from '@shared/i18n/message'
import { rendersAs } from '@/tests/messages'
import created from '@/tests/fixtures/settings/auth-user-add_api_key.handmade.json'
import { useApiKeysStore } from '../../../stores/users/apiKeys'
import UserApiKeys from '../UserApiKeys.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/clipboard', () => ({ copyText: vi.fn() }))
vi.mock('@/lib/download', () => ({ saveText: vi.fn() }))

enableAutoUnmount(afterEach)

const warning = 'A new API key was created. Copy the secret now: it is not shown again.'
const bobKey = { username: 'bob', key: 'BOBKEY', id: btoa('BOBKEY') }
const aliceKey = { username: 'alice', key: 'ALICEKEY', id: btoa('ALICEKEY') }
const otherAliceKey = { username: 'alice', key: 'ALICEKEY2', id: btoa('ALICEKEY2') }
const newKey = { username: 'alice', key: created.key, id: btoa(created.key) }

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
    global: { plugins: [pinia, router, createBootstrap()] },
  })
  await flushPromises()
  return { wrapper, props }
}

const buttons = (label: string) =>
  [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === label)
const button = (label: string) => buttons(label)[0]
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
const isSecretShown = () => input('Secret') !== null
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
    const card = document.querySelector('.settings-card')!
    expect(card.querySelector('h2')?.textContent?.trim()).toBe('API keys')
    expect(card.textContent).toContain('The secret is shown once, right after the key is created.')
    expect(card.textContent).toContain('ALICEKEY')
    expect(card.textContent).not.toContain('BOBKEY')
    expect(buttons('Remove API key')).toHaveLength(1)
    expect(button('Create API key')).toBeDefined()
    expect(isSecretShown()).toBe(false)
  })

  it('offers no removal without a key', async () => {
    rows = [bobKey]
    await open()
    expect(button('Remove API key')).toBeUndefined()
    expect(button('Create API key')).toBeDefined()
  })

  it('says that the keys could not be loaded, and tries again', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('offline'))
    await open()
    await vi.waitFor(() =>
      expect(document.querySelector('[role=alert].alert-danger')?.textContent).toContain(
        'Could not load the API keys.'
      )
    )
    await click(button('Retry'))
    expect(document.body.textContent).toContain('ALICEKEY')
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
      expect(button('Create API key')).toBeUndefined()
      expect(state()).not.toContain(created.secret)
      expect(JSON.stringify(emit.mock.calls)).not.toContain(created.secret)
      expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(created.secret)
    })

    it('moves the focus from the button to what it says', async () => {
      await open()
      await create()
      const focused = document.activeElement!
      const label = document.getElementById(focused.getAttribute('aria-labelledby')!)
      expect(label?.textContent?.trim()).toBe(warning)
    })

    it('never saves the user', async () => {
      await open()
      await create()
      for (const label of ['Key', 'Secret']) {
        // jsdom has no implicit submission: that Enter is prevented is what counts.
        const enter = new KeyboardEvent('keydown', {
          key: 'Enter',
          bubbles: true,
          cancelable: true,
        })
        expect(input(label)!.dispatchEvent(enter)).toBe(false)
      }
      for (const b of document.querySelectorAll('.settings-card button')) {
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
      expect(isSecretShown()).toBe(false)
      expect(document.body.textContent).toContain('BOBKEY')
      expect(document.body.textContent).not.toContain('ALICEKEY')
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
      const trigger = buttons('Remove API key')[index]!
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
        'Scripts and tools that use it can no longer reach the firewall. This action is not reversible.'
      )
      expect(postJson).not.toHaveBeenCalled()
      rows = [aliceKey]
      await click(button('Proceed'))
      expect(postJson).toHaveBeenCalledExactlyOnceWith(
        '/auth/user/del_api_key/{id}',
        {},
        { id: otherAliceKey.id }
      )
      expect(document.body.textContent).toContain('ALICEKEY')
      expect(document.body.textContent).not.toContain('ALICEKEY2')
    })

    it('keeps the focus in the card when the button goes', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      await open()
      await ask()
      rows = []
      await click(button('Proceed'))
      expect(button('Remove API key')).toBeUndefined()
      expect(document.querySelector('.settings-card')!.contains(document.activeElement)).toBe(true)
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
      expect(buttons('Remove API key')).toHaveLength(2)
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
      expect(document.querySelector('.settings-card')!.textContent).toContain(
        'Could not remove the API key.'
      )
      expect(document.body.textContent).toContain('ALICEKEY')
    })

    it('takes the secret of a key along', async () => {
      await open()
      rows = [aliceKey, newKey]
      await create()
      expect(isSecretShown()).toBe(true)
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      await ask(1)
      rows = [aliceKey]
      await click(button('Proceed'))
      expect(isSecretShown()).toBe(false)
      expect(button('Create API key')).toBeDefined()
    })

    it('leaves the secret of another key', async () => {
      await open()
      rows = [aliceKey, newKey]
      await create()
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      await ask(0)
      rows = [newKey]
      await click(button('Proceed'))
      expect(input('Secret')!.value).toBe(created.secret)
    })
  })
})
