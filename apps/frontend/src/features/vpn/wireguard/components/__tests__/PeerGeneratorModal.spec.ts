import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { usePeerGeneratorStore } from '../../stores/peerGenerator'
import PeerGeneratorModal from '../PeerGeneratorModal.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:,' } }))
enableAutoUnmount(afterEach)

const answers: Record<string, unknown> = {
  '/wireguard/client/get_client_builder': {
    configbuilder: {
      servers: { s1: { value: 'wg', selected: 0 }, s2: { value: 'wg2', selected: 0 } },
    },
  },
  '/wireguard/client/get_server_info/{uuid}': {
    status: 'ok',
    endpoint: 'old.example.com:51820',
    peer_dns: '',
    allowed_ips: '',
    mtu: '',
    pubkey: 'server-pub',
    address: '10.0.0.2/32',
  },
  '/wireguard/server/search_server': { rows: [{ uuid: 's1', port: '51820' }] },
}

/** The firewall's messages, by its field names: on save, and from its check while editing. */
let onSave: Record<string, string>
let onCheck: Record<string, string>
const rejected = (messages: Record<string, string>) => ({
  result: Object.keys(messages).length ? 'failed' : 'saved',
  validations: Object.fromEntries(
    Object.entries(messages).map(([field, message]) => [`configbuilder.${field}`, message])
  ),
})

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  document.body.innerHTML = ''
  localStorage.clear()
  setActivePinia(createPinia())
  onSave = {}
  onCheck = {}
  vi.mocked(getJson).mockImplementation(async (path) => answers[path])
  vi.mocked(postJson).mockImplementation(async (path) =>
    rejected(path === '/wireguard/client/add_client_builder' ? onSave : onCheck)
  )
  mount(PeerGeneratorModal, { attachTo: document.body })
  await usePeerGeneratorStore().openGenerator('s1')
  await answered()
})
afterEach(() => void vi.useRealTimers())

/** Past the pause after which the firewall checks the peer. */
async function answered() {
  await flushPromises()
  await vi.advanceTimersByTimeAsync(300)
  await flushPromises()
}

/** An emptied message may still be in the page, fading out. */
const errorOf = (id: string) =>
  document.getElementById(`${id}-error`)?.textContent?.trim() || undefined

async function type(id: string, value: string) {
  const input = document.getElementById(id) as HTMLInputElement
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

async function save() {
  document
    .getElementById('peer-generator-form')!
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flushPromises()
}

it("drops a save's message once its field is edited, then shows the check's", async () => {
  onSave = { name: 'Name is taken.', psk: 'Bad key.' }
  await save()
  expect(errorOf('peer-name')).toBe('Name is taken.')

  onCheck = { name: 'Name is too long.' }
  await type('peer-name', 'phone')
  expect(errorOf('peer-name')).toBeUndefined()
  // Not edited: its message still holds.
  expect(errorOf('peer-psk')).toBe('Bad key.')

  await answered()
  expect(errorOf('peer-name')).toBe('Name is too long.')

  // The next rejected save brings its message back.
  onCheck = {}
  await type('peer-name', 'tablet')
  await save()
  expect(errorOf('peer-name')).toBe('Name is taken.')
})

it("drops it for a field the firewall names otherwise than the generator's form", async () => {
  onSave = { endpoint: 'Bad endpoint.' }
  await save()
  expect(errorOf('peer-endpoint')).toBe('Bad endpoint.')
  await type('peer-endpoint-port', '51821')
  expect(errorOf('peer-endpoint')).toBeUndefined()

  usePeerGeneratorStore().setMode('peer')
  await answered()
  onSave = { pubkey: 'Bad public key.', serverport: 'Bad port.', servers: 'Bad instance.' }
  await save()
  expect(errorOf('peer-their-pubkey')).toBe('Bad public key.')
  expect(errorOf('peer-their-port')).toBe('Bad port.')
  expect(errorOf('peer-instance')).toBe('Bad instance.')
  await type('peer-their-pubkey', 'other')
  await type('peer-their-port', '51822')
  expect(errorOf('peer-their-pubkey')).toBeUndefined()
  expect(errorOf('peer-their-port')).toBeUndefined()
  await usePeerGeneratorStore().selectInstance('s2')
  await flushPromises()
  expect(errorOf('peer-instance')).toBeUndefined()
})

it('keeps Save disabled while an address does not parse', async () => {
  // Text left in a field of the other mode does not count.
  await type('peer-dns', 'nonsense')
  usePeerGeneratorStore().setMode('peer')
  await answered()
  const button = () =>
    document.querySelector<HTMLButtonElement>('button[form="peer-generator-form"]')!
  expect(button().disabled).toBe(false)
  await type('peer-address', 'nonsense')
  expect(button().disabled).toBe(true)
  await type('peer-address', '')
  expect(button().disabled).toBe(false)
})
