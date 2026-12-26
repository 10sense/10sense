import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import rows from '@/tests/fixtures/settings/core-tunables-configured-search_item.handmade.json'
import { inShell } from '@/tests/reconfigureShell'
import { useTunablesStore } from '../../stores/tunables'
import TunablesView from '../TunablesView.vue'
import SettingsFrame from '../../../components/SettingsFrame.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

enableAutoUnmount(afterEach)

const list = '/settings/hardware/tunables'
const configuredId = '3a8f2f0e-6d1c-4b0e-9a55-0f6a2f7c1b11'
const defaultId = '0add3c58db981d0d24d5d4ab322e3695'

beforeEach(() => {
  vi.mocked(postSearch).mockReset().mockResolvedValue(rows)
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

async function mountView(path = list) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: `${list}/edit/:id`, component: TunablesView },
      { path: '/:p(.*)*', meta: { page: 'settings/hardware' }, component: TunablesView },
    ],
  })
  await router.push(path)
  const pinia = createPinia()
  setActivePinia(pinia)
  // The view in its page's frame, which has the pending-changes button.
  const wrapper = mount(inShell(SettingsFrame, { page: 'hardware' }), {
    attachTo: document.body,
    global: { plugins: [pinia, router], stubs: { PendingChangesButton: false } },
  })
  await flushPromises()
  // From the body: the pending-changes menu is teleported there.
  const button = (label: string) =>
    new DOMWrapper(document.body).findAll('button').find((b) => b.text() === label)
  return { wrapper, router, button, store: useTunablesStore() }
}

describe('TunablesView', () => {
  it('shows the tunables in a table with a caption and header cells', async () => {
    const { wrapper } = await mountView()
    const table = wrapper.get('table')
    expect(table.get('caption').text()).toBe('Tunables')
    expect(table.findAll('thead th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['Tunable', 'col'],
      ['Value', 'col'],
      ['Description', 'col'],
    ])
    expect(
      table
        .findAll('tbody tr')
        .map((tr) => tr.findAll('th, td').map((cell) => cell.text().replace(/\s+/g, ' ')))
    ).toEqual([
      ['kern.randompid', '1', 'Random PID modulus'],
      ['net.inet.tcp.tso', '0', 'TCP Offload Engine'],
      ['vfs.read_max System default', '32', 'Cluster read-ahead max block count'],
    ])
    expect(table.findAll('tbody th').every((th) => th.attributes('scope') === 'row')).toBe(true)
  })

  it('links configured tunables and system defaults to their drawers', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.findAll('tbody a').map((a) => a.attributes('href'))).toEqual([
      `${list}/edit/9c1b7a52-84f3-4d6e-8d1f-2b6f0c9e7d22`,
      `${list}/edit/${configuredId}`,
      `${list}/edit/${defaultId}`,
    ])
  })

  it('fades the system defaults, and marks them with an icon and a text', async () => {
    const { wrapper } = await mountView()
    const trs = wrapper.findAll('tbody tr')
    expect(trs.map((tr) => tr.classes('text-medium-emphasis'))).toEqual([false, false, true])
    expect(trs.map((tr) => tr.find('th svg[aria-hidden=true]').exists())).toEqual([
      false,
      false,
      true,
    ])
  })

  it('marks the row of the open drawer', async () => {
    const { wrapper } = await mountView(`${list}/edit/${configuredId}`)
    expect(wrapper.get('tr[aria-current]').text()).toContain('net.inet.tcp.tso')
  })

  it('links a tunable without a name all the same', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...rows.rows[0], tunable: '' }] })
    const { wrapper } = await mountView()
    expect(wrapper.get('tbody a').text()).toBe('–')
  })

  it('has "Add tunable", and no Save', async () => {
    const { wrapper, button } = await mountView()
    const links = wrapper.findAll('a').filter((a) => a.text() === 'Add tunable')
    expect(links.map((a) => a.attributes('href'))).toEqual([`${list}/create`])
    expect(button('Save')).toBeUndefined()
  })

  it('shows that changes are pending until they are applied', async () => {
    const { button, store } = await mountView()
    expect(button('Apply changes')).toBeUndefined()

    store.apply.mark()
    await flushPromises()
    await button('Apply changes')!.trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/tunables/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(button('Apply changes')).toBeUndefined()
  })

  it('says why the list could not be loaded, and loads it again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    // Inline above the list, not as a toast.
    expect(errors()).toEqual([])
    const alert = wrapper.findAll('[role="alert"]').find((a) => a.text() !== '')!
    expect(alert.text()).toContain('Could not load the tunables.')
    expect(wrapper.text()).not.toContain('No tunables.')
    expect(wrapper.find('table').exists()).toBe(false)

    restoreConnection()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(3)
    expect(wrapper.text()).not.toContain('Could not load the tunables.')
  })

  it('loads the list again on Retry', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    const alert = wrapper.findAll('[role="alert"]').find((a) => a.text() !== '')!
    await alert
      .findAll('button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(3)
    expect(wrapper.text()).not.toContain('Could not load the tunables.')
  })
})
