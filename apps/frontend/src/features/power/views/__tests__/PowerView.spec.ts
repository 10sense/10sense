import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createBootstrap } from 'bootstrap-vue-next'
import { postJson } from '@/lib/api'
import PowerView from '../PowerView.vue'

vi.mock('@/lib/api', () => ({ postJson: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

const mountView = () =>
  mount(PowerView, { attachTo: document.body, global: { plugins: [createBootstrap()] } })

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

    dialogButton(label)!.click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(path)
    expect(dialog()!.textContent).toContain(progress)
    expect(dialog()!.querySelector('.progress-bar-animated')).not.toBeNull()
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
    await vi.waitFor(() =>
      expect(wrapper.findComponent({ name: 'BModal' }).props('modelValue')).toBe(false)
    )
  })

  // bootstrap-vue-next before 1.2.4 (#3374): the frame of the opening, if it came after the
  // closing, opened the modal again for good. On a busy machine it does.
  it('stays closed when the frame of the opening comes after the request failed', async () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frames[id - 1] = () => {}
    })
    try {
      vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
      const wrapper = mountView()
      await ask(wrapper, 'Shut down')
      dialogButton('Shut down')!.click()
      await flushPromises()
      // The closing's timers run first, then the frames.
      await new Promise((resolve) => setTimeout(resolve, 10))
      frames.splice(0).forEach((frame) => frame(performance.now()))
      await flushPromises()
      expect(wrapper.findComponent({ name: 'BModal' }).props('modelValue')).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
