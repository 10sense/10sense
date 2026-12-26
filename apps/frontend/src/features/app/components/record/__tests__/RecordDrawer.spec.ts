import { afterEach, describe, expect, it } from 'vitest'
import { text as message, type Message } from '@shared/i18n/message'
import { h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import RecordDrawer from '../RecordDrawer.vue'

enableAutoUnmount(afterEach)

interface Lease {
  address: string
}

async function mountDrawer(props: {
  record?: Lease
  loaded: boolean
  error?: Message[] | null
  loading?: boolean
  goneText?: string
}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/leases/edit/a')
  const wrapper = mount(RecordDrawer<Lease>, {
    props: { title: 'Lease', closeTo: '/leases', record: undefined, ...props },
    slots: {
      default: ({ record }: { record: Lease }) => h('p', { id: 'address' }, record.address),
    },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const drawer = () => document.querySelector('.route-drawer')!
const text = () => drawer().textContent ?? ''
const status = () => drawer().querySelector('[role=status]')?.textContent?.trim()

describe('RecordDrawer', () => {
  it('shows the record', async () => {
    await mountDrawer({ record: { address: '192.0.2.1' }, loaded: true })
    expect(drawer().querySelector('#address')?.textContent).toBe('192.0.2.1')
    expect(text()).not.toContain('not found')
  })

  it('shows a placeholder, and says so, until the source has loaded', async () => {
    await mountDrawer({ loaded: false })
    expect(status()).toBe('Loading…')
    expect(drawer().querySelector('#address')).toBeNull()
    expect(text()).not.toContain('not found')
  })

  it('says that a record is not in a loaded source, in the given words', async () => {
    await mountDrawer({ loaded: true })
    expect(text()).toContain('This entry was not found.')
    document.body.innerHTML = ''
    await mountDrawer({ loaded: true, goneText: 'The lease has expired.' })
    expect(text()).toContain('The lease has expired.')
  })

  it('waits for a load that is running before it says so', async () => {
    await mountDrawer({ loaded: true, loading: true })
    expect(status()).toBe('Loading…')
    expect(text()).not.toContain('not found')
  })

  it('says why its source did not load, not that the record is gone', async () => {
    await mountDrawer({ loaded: false, error: [message('Could not load the leases.')] })
    expect(status()).toBe('')
    expect(drawer().querySelector('.v-alert[role=alert]')?.textContent).toContain(
      'Could not load the leases.'
    )
    expect(text()).not.toContain('not found')
    expect(drawer().querySelector('#address')).toBeNull()
  })

  it('hides a record from before when its source fails, and shows it again when one works', async () => {
    const wrapper = await mountDrawer({ loaded: true, record: { address: '1' } })
    const hidden = () => drawer().querySelector('#address')!.closest('[style*="display: none"]')
    expect(hidden()).toBeNull()
    await wrapper.setProps({ error: [message('Could not load the leases.')] })
    expect(drawer().querySelector('.v-alert[role=alert]')?.textContent).toContain(
      'Could not load the leases.'
    )
    expect(hidden()).not.toBeNull()
    await wrapper.setProps({ error: null })
    expect(drawer().querySelector('.v-alert[role=alert]')).toBeNull()
    expect(hidden()).toBeNull()
  })

  it('closes with its Close button', async () => {
    const wrapper = await mountDrawer({ record: { address: '192.0.2.1' }, loaded: true })
    const close = [...drawer().querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Close'
    )!
    close.click()
    await flushPromises()
    expect(wrapper.vm.$router.currentRoute.value.path).toBe('/leases')
  })
})
