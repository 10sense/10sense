import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { interfacesPaths } from '../../../paths'
import PacketCaptureView from '../PacketCaptureView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), getFile: vi.fn() }))
enableAutoUnmount(afterEach)

const form = {
  packetcapture: {
    settings: {
      interface: { vtnet0: { value: 'vtnet0 [LAN]', selected: 0 } },
      fam: { any: { value: 'Any', selected: 1 }, ip6: { value: 'IPv6 only', selected: 0 } },
      protocol: { any: { value: 'any', selected: 1 }, icmp6: { value: 'ICMP6', selected: 0 } },
    },
  },
}
const running = {
  id: 'job1',
  status: 'running',
  interface: 'vtnet0',
  description: '',
  fam: 'ip6',
  protocol_not: '1',
  protocol: 'icmp6',
  host: '',
  port_not: '0',
  port: '',
  count: '100',
}

/** The assigned interfaces, which name and colour the devices. */
const interfacesInfo = {
  rows: [{ identifier: 'lan', device: 'vtnet0', description: 'LAN', config: {} }],
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/diagnostics/packet_capture/get'
        ? form
        : path === '/interfaces/overview/interfaces_info'
          ? interfacesInfo
          : { rows: [running] }
    )
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(interfacesPaths.packetCapture)
  const wrapper = mount(PacketCaptureView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

describe('PacketCaptureView', () => {
  it('lists the jobs by the names the form gives their interfaces and filter', async () => {
    const wrapper = await mountView()
    const row = wrapper.get('tbody tr')
    // A job without a description is named after its interfaces.
    expect(row.get('th').text()).toContain('vtnet0 [LAN]')
    expect(row.text()).toContain('IPv6 only · not ICMP6')
    // The device's interface, in its colour.
    expect(row.findAll('.interface-badge').map((badge) => badge.text())).toEqual(['LAN'])
    expect(row.text()).toContain('100')
    expect(wrapper.get(`a[href="${interfacesPaths.packetCapture}/create"]`).text()).toBe('Add job')
  })

  it('reads the jobs again every second, without a Refresh button', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    try {
      const searches = () =>
        vi.mocked(getJson).mock.calls.filter(([path]) => path.endsWith('/search_jobs')).length
      const wrapper = await mountView()
      expect(wrapper.find('button[aria-label="Refresh"]').exists()).toBe(false)
      expect(searches()).toBe(1)
      vi.advanceTimersByTime(1000)
      await flushPromises()
      vi.advanceTimersByTime(1000)
      await flushPromises()
      expect(searches()).toBe(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('removes a stopped job once confirmed; a running one cannot be removed', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/diagnostics/packet_capture/get'
        ? form
        : { rows: [running, { ...running, id: 'job2', status: 'stopped', description: 'Old' }] }
    )
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const wrapper = await mountView()
    const removeButton = (name: string) =>
      wrapper.get(`button[aria-label="Remove the capture of ${name}"]`)
    expect(removeButton('vtnet0 [LAN]').attributes('disabled')).toBeDefined()
    expect(removeButton('Old').attributes('disabled')).toBeUndefined()

    await removeButton('Old').trigger('click')
    await vi.waitFor(() => expect(document.querySelector('.confirm-popover')).not.toBeNull())
    const confirm = [
      ...document.querySelectorAll<HTMLButtonElement>('.confirm-popover button'),
    ].find((b) => b.textContent?.trim() === 'Remove job')!
    confirm.click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/packet_capture/remove/{jobid}',
      {},
      { jobid: 'job2' }
    )
  })

  it('stops a running job from its row', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    const wrapper = await mountView()
    await wrapper.get('button[aria-label="Stop the capture of vtnet0 [LAN]"]').trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/packet_capture/stop/{jobid}',
      {},
      { jobid: 'job1' }
    )
  })
})
