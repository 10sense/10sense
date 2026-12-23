import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useConnectionStore } from '@/features/app/stores/connectionStore'
import { postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useSessionStore } from '@/store/sessionStore'
import PowerView from '../PowerView.vue'

vi.mock('@/lib/api', () => ({ postJson: vi.fn(), recheck: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

let router: Router

beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/power', component: PowerView },
      { path: '/dashboard', name: 'Dashboard', component: { template: '<div />' } },
    ],
  })
  await router.push('/power')
})

const mountView = () => mount(PowerView, { attachTo: document.body, global: { plugins: [router] } })

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')
const dialogButton = (label: string) =>
  [...(dialog()?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === label)

async function ask(wrapper: ReturnType<typeof mountView>, label: string) {
  await wrapper
    .findAll('button')
    .find((b) => b.text() === label)!
    .trigger('click')
  await vi.waitFor(() => expect(dialogButton(label)).toBeDefined())
}

describe('PowerView', () => {
  it.each([
    ['Shut down', '/core/system/halt', 'The firewall is shutting down.'],
    ['Restart', '/core/system/reboot', 'The firewall is rebooting.'],
  ])('%s: asks first, then stays open with a moving bar', async (label, path, progress) => {
    const wrapper = mountView()
    await ask(wrapper, label)
    expect(postJson).not.toHaveBeenCalled()
    const connection = useConnectionStore()
    expect(connection.downtimeExpected).toBe(false)

    dialogButton(label)!.click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(path)
    // The modal tells of it, not the connection-lost dialog.
    expect(connection.downtimeExpected).toBe(true)
    expect(dialog()!.textContent).toContain(progress)
    expect(dialog()!.querySelector('.v-progress-linear')).not.toBeNull()
    expect(dialog()!.querySelectorAll('button')).toHaveLength(0)
  })

  it('offers only what the user may do', () => {
    vi.spyOn(useSessionStore(), 'can').mockImplementation((url) => url.endsWith('/reboot'))
    expect(
      mountView()
        .findAll('button')
        .map((b) => b.text())
    ).toEqual(['Restart'])
  })

  it('sends nothing on Cancel', async () => {
    const wrapper = mountView()
    await ask(wrapper, 'Restart')
    dialogButton('Cancel')!.click()
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('stops listening once it is gone', async () => {
    mountView().unmount()
    const push = vi.spyOn(router, 'push')
    bus.emit('instance:up')
    await flushPromises()
    expect(push).not.toHaveBeenCalled()
  })

  it('closes the modal when the request fails', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const wrapper = mountView()
    await ask(wrapper, 'Shut down')
    dialogButton('Shut down')!.click()
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.findComponent(AppDialog).props('modelValue')).toBe(false))
  })

  it.each(['Shut down', 'Restart'])(
    '%s: closes the modal and goes to the dashboard once the firewall is back',
    async (label) => {
      const wrapper = mountView()
      await ask(wrapper, label)
      dialogButton(label)!.click()
      await flushPromises()
      const connection = useConnectionStore()
      expect(connection.downtimeExpected).toBe(true)

      bus.emit('instance:up')
      await vi.waitFor(() =>
        expect(wrapper.findAllComponents(AppDialog).map((d) => d.props('modelValue'))).toEqual([
          false,
          false,
        ])
      )
      expect(connection.downtimeExpected).toBe(false)
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('Dashboard'))
    }
  )
})
