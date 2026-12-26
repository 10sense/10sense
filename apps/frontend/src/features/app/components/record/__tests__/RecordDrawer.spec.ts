import { afterEach, describe, expect, it } from 'vitest'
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
  failed?: boolean
  denied?: boolean
  loading?: boolean
  goneText?: string
}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/leases/edit/a')
  mount(RecordDrawer<Lease>, {
    props: { title: 'Lease', closeTo: '/leases', record: undefined, ...props },
    slots: {
      default: ({ record }: { record: Lease }) => h('p', { id: 'address' }, record.address),
    },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  await flushPromises()
  return router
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

  it('says that the record could not be loaded when its source failed, not that it is gone', async () => {
    await mountDrawer({ loaded: false, failed: true })
    expect(status()).toBe('')
    expect(drawer().querySelector('.v-alert[role=alert]')?.textContent).toContain(
      'This entry could not be loaded.'
    )
    expect(text()).not.toContain('not found')
    expect(drawer().querySelector('#address')).toBeNull()
  })

  it('says that its source was refused, also in place of a record from before', async () => {
    await mountDrawer({ loaded: true, failed: true, denied: true, record: { address: '1' } })
    expect(drawer().querySelector('.v-alert[role=alert]')?.textContent).toContain(
      'lacks the privilege'
    )
    expect(drawer().querySelector('#address')).toBeNull()
    expect(text()).not.toContain('could not be loaded')
  })

  it('closes with its Close button', async () => {
    const router = await mountDrawer({ record: { address: '192.0.2.1' }, loaded: true })
    const close = [...drawer().querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Close'
    )!
    close.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/leases')
  })
})
