import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { interfacesPaths } from '../../../paths'
import { usePacketCaptureStore } from '../../stores/packetCapture'
import CaptureJob from '../CaptureJob.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), getFile: vi.fn() }))
enableAutoUnmount(afterEach)

const job = {
  id: 'job1',
  status: 'stopped',
  interface: 'vtnet0',
  description: 'DNS replies',
  promiscuous: '0',
  fam: 'ip',
  protocol_not: '0',
  protocol: 'udp',
  host: '10.0.0.5',
  port_not: '0',
  port: '53',
  snaplen: '',
  count: '0',
}
const view = (detail: string) => ({
  status: 'ok',
  interfaces: {
    vtnet0: {
      name: 'LAN',
      rows: [
        {
          timestamp: '2026-12-21T14:00:00.123456',
          esrc: 'bc:24:11:00:00:01',
          edst: 'bc:24:11:00:00:02',
          raw: `IP 10.0.0.5.53 > 10.0.0.2.5353: UDP (${detail})`,
        },
      ],
    },
  },
})

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path, params) =>
      path === '/diagnostics/packet_capture/search_jobs'
        ? { rows: [job] }
        : view(String(params?.detail))
    )
})

let wrapper: VueWrapper
async function openDrawer(id: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${interfacesPaths.packetCapture}/edit/${id}`)
  await usePacketCaptureStore().list.load()
  wrapper = mount(CaptureJob, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return router
}

const drawer = () => document.body.querySelector('.route-drawer')
const text = () => drawer()?.textContent ?? ''
const button = (label: string) =>
  [...(drawer()?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === label)

describe('CaptureJob', () => {
  it('shows the job, its filter and its packets', async () => {
    await openDrawer('job1')
    expect(text()).toContain('DNS replies')
    expect(text()).toContain('Stopped')
    expect(text()).toContain('ip · udp · 10.0.0.5 · port 53')
    expect(text()).toContain('No limit')
    expect(text()).toContain('LAN (vtnet0)')
    expect(text()).toContain('2026-12-21 14:00:00.123456')
    expect(text()).toContain('bc:24:11:00:00:01 → bc:24:11:00:00:02')
    expect(text()).toContain('UDP (normal)')
  })

  it('reads the packets again at another level of detail', async () => {
    await openDrawer('job1')
    button('High')!.click()
    await flushPromises()
    expect(getJson).toHaveBeenLastCalledWith('/diagnostics/packet_capture/view/{jobid}/{detail}', {
      jobid: 'job1',
      detail: 'high',
    })
    expect(text()).toContain('UDP (high)')
  })

  it('reads the packets of a running job every second, and not of a stopped one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const views = () =>
        vi.mocked(getJson).mock.calls.filter(([path]) => path.includes('/view/')).length
      await openDrawer('job1')
      vi.advanceTimersByTime(3000)
      await flushPromises()
      expect(views()).toBe(1)

      vi.mocked(getJson).mockImplementation(async (path, params) =>
        path === '/diagnostics/packet_capture/search_jobs'
          ? { rows: [{ ...job, status: 'running' }] }
          : view(String(params?.detail))
      )
      await usePacketCaptureStore().list.load()
      await flushPromises()
      // At once when it runs, then every second.
      expect(views()).toBe(2)
      vi.advanceTimersByTime(1000)
      await flushPromises()
      vi.advanceTimersByTime(1000)
      await flushPromises()
      expect(views()).toBe(4)
    } finally {
      vi.useRealTimers()
    }
  })

  it('says that the packets are loading, until they are there', async () => {
    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/diagnostics/packet_capture/search_jobs'
        ? { rows: [job] }
        : new Promise((resolve) => (answer = resolve))
    )
    await openDrawer('job1')
    const announced = () =>
      [...drawer()!.querySelectorAll('[role=status]')].map((region) => region.textContent?.trim())
    expect(announced()).toContain('Loading…')
    answer(view('normal'))
    await flushPromises()
    expect(announced()).not.toContain('Loading…')
    expect(text()).toContain('UDP (normal)')
  })

  describe('when the packets do not load', () => {
    const failing = (status: number) =>
      vi.mocked(getJson).mockImplementation(async (path) => {
        if (path === '/diagnostics/packet_capture/search_jobs') return { rows: [job] }
        throw httpError(status)
      })
    const none = 'has no packets'

    it('says a refusal in their place, without a toast', async () => {
      const { errors } = recordToasts()
      failing(403)
      await openDrawer('job1')
      expect(drawer()!.querySelector('.v-alert[role=alert]')?.textContent).toContain(
        'Could not load the captured packets. The API key lacks the privilege'
      )
      expect(text()).not.toContain(none)
      expect(errors()).toEqual([])
    })

    it('reports another failure as a toast, and shows nothing in their place', async () => {
      const { errors } = recordToasts()
      failing(500)
      await openDrawer('job1')
      expect(errors()).toEqual([expect.stringContaining('Could not load the captured packets.')])
      expect(text()).not.toContain('Loading…')
      expect(drawer()!.querySelector('.v-alert[role=alert]')).toBeNull()
      expect(text()).not.toContain(none)
      expect(button('Retry')).toBeUndefined()
    })

    it('keeps the packets it has when they fail at another level of detail', async () => {
      const { errors } = recordToasts()
      await openDrawer('job1')
      failing(500)
      button('High')!.click()
      await flushPromises()
      expect(errors()).toHaveLength(1)
      expect(text()).toContain('UDP (normal)')
    })
  })

  it('starts a stopped job again', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    await openDrawer('job1')
    button('Start again')!.click()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/packet_capture/start/{jobid}',
      {},
      { jobid: 'job1' }
    )
  })

  it('does not call a job gone when the jobs failed to load', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('timeout'))
    await openDrawer('job1')
    expect(text()).not.toContain('This capture job no longer exists.')
  })

  it('says so when the job is gone', async () => {
    await openDrawer('nope')
    expect(text()).toContain('This capture job no longer exists.')
  })

  it.each([
    ['closes once the job is removed', undefined, interfacesPaths.packetCapture],
    ['leaves the user where they went during the removal', '/elsewhere', '/elsewhere'],
  ])('%s', async (_, leaveTo, end) => {
    let answer!: (value: unknown) => void
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const router = await openDrawer('job1')
    wrapper.findComponent(RecordRemoval).vm.$emit('confirm')
    await flushPromises()
    expect(postJson).toHaveBeenCalled()
    if (leaveTo) await router.push(leaveTo)
    answer({ status: 'ok' })
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(end)
  })
})
