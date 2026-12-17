import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { useConnectionStore } from '@/features/app/stores/connectionStore'
import { postJson } from '@/lib/api'
import PowerView from '../PowerView.vue'

vi.mock('@/lib/api', () => ({ postJson: vi.fn(), recheck: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

const mountView = () => mount(PowerView, { attachTo: document.body })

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

  it('sends nothing on Cancel', async () => {
    const wrapper = mountView()
    await ask(wrapper, 'Restart')
    dialogButton('Cancel')!.click()
    await flushPromises()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('closes the modal when the request fails', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    const wrapper = mountView()
    await ask(wrapper, 'Shut down')
    dialogButton('Shut down')!.click()
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.findComponent(AppDialog).props('modelValue')).toBe(false))
  })
})
