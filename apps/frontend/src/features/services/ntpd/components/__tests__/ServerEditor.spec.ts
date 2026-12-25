import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import ServerEditor from '../ServerEditor.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(async () => ({ rows: [] })),
}))
enableAutoUnmount(afterEach)

const list = '/services/network-time/servers'

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/tensense/ntp_servers/search'
        ? { rows: [] }
        : {
            server: {
              host: 'time.example.com',
              prefer: '1',
              pool: '0',
              iburst: '0',
              noselect: '0',
            },
          }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
})

async function openDrawer(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(ServerEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
}

const input = (name: string) =>
  document.body.querySelector<HTMLInputElement>(`#ntp-server-${name}`)!
async function type(name: string, value: string) {
  input(name).value = value
  input(name).dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

describe('ServerEditor', () => {
  it('reads a server by its host', async () => {
    await openDrawer('time.example.com')
    expect(input('host').value).toBe('time.example.com')
    expect(input('prefer').checked).toBe(true)
    expect(input('pool').checked).toBe(false)
    expect(input('pool').disabled).toBe(false)
  })

  it('locks the pool option on for a pool.ntp.org host, as upstream', async () => {
    await openDrawer()
    await type('host', '0.opnsense.pool.ntp.org')
    expect(input('pool').checked).toBe(true)
    expect(input('pool').disabled).toBe(true)
    await type('host', 'ntp.example.com')
    expect(input('pool').disabled).toBe(false)
  })
})
