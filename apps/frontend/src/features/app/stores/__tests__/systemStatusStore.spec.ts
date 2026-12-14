import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import all from '@/tests/fixtures/app/core-system-status-all.handmade.json'
import empty from '@/tests/fixtures/app/core-system-status-empty.json'
import { rendersAs } from '@/tests/messages'
import { upstreamPagePath } from '../../systemStatusPaths'
import { useSystemStatusStore } from '../systemStatusStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const subsystem = (over: object = {}) => ({
  title: 'Crash Reporter',
  message: 'An issue was detected.',
  status: 'ERROR',
  location: '/crash_reporter.php',
  timestamp: 1000,
  persistent: false,
  isBanner: false,
  ...over,
})
const answer = (subsystems?: object) => ({
  metadata: { system: { status: 'ERROR', message: 'No pending messages', title: 'System' } },
  ...(subsystems ? { subsystems } : {}),
})

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  bus.all.clear()
})

describe('systemStatusStore', () => {
  it('separates the banner from the messages and tells which can be dismissed', async () => {
    vi.mocked(getJson).mockResolvedValue(
      answer({
        crashreporter: subsystem(),
        diskspace: subsystem({ persistent: true, location: null, timestamp: null }),
        ikev1: subsystem({ location: null }),
        booting: subsystem({ isBanner: true, persistent: true }),
      })
    )
    const store = useSystemStatusStore()
    await store.load('/dashboard')
    expect(store.messages.map((m) => [m.id, m.canDismiss, m.time])).toEqual([
      ['crashreporter', true, 1_000_000],
      ['diskspace', false, null],
      ['ikev1', false, 1_000_000],
    ])
    expect(store.banner?.id).toBe('booting')
  })

  it('has no messages when the firewall sends no subsystems', async () => {
    vi.mocked(getJson).mockResolvedValue(answer())
    const store = useSystemStatusStore()
    await store.load('/dashboard')
    expect(store.messages).toEqual([])
    expect(store.banner).toBeNull()
  })

  // As captured from a firewall with nothing to report: the level is a number.
  it('reads the answer without any message', async () => {
    vi.mocked(getJson).mockResolvedValue(empty)
    const store = useSystemStatusStore()
    await store.load('/dashboard')
    expect(store.status.error).toBeNull()
    expect(store.status.data?.level).toBe('OK')
  })

  it('reads every kind of status upstream has', async () => {
    vi.mocked(getJson).mockResolvedValue(all)
    const store = useSystemStatusStore()
    await store.load('/dashboard')
    expect(store.status.error).toBeNull()
    expect(store.messages.map((m) => [m.id, m.level, m.canDismiss])).toEqual([
      ['diskspace', 'ERROR', false],
      ['crashreporter', 'ERROR', true],
      ['firewall', 'ERROR', true],
      ['unboundblocklist', 'WARNING', false],
    ])
    expect(store.status.data?.messages).toHaveLength(18)
    expect(store.banner?.id).toBe('rootlock')
  })

  it('asks for the upstream page, and again after an apply', async () => {
    vi.mocked(getJson).mockResolvedValue(answer())
    const store = useSystemStatusStore()
    await store.load('/services/unbound/settings')
    bus.emit('system:changed')
    expect(vi.mocked(getJson).mock.calls.map((c) => c[2])).toEqual([
      { path: '/ui/unbound/general' },
      { path: '/ui/unbound/general' },
    ])
  })

  it('reloads after a dismissal, and says when it is refused', async () => {
    vi.mocked(getJson).mockResolvedValue(answer())
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'ok' })
    const notified = vi.fn()
    bus.on('notify', notified)
    const store = useSystemStatusStore()
    expect(await store.dismissal.run('crashreporter')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/core/system/dismiss_status', {
      subject: 'crashreporter',
    })
    expect(getJson).toHaveBeenCalledTimes(1)
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    expect(await store.dismissal.run('crashreporter')).toBe(false)
    expect(notified.mock.calls[0]![0].message).toEqual(rendersAs('Could not dismiss the message.'))
  })

  it('leaves an unmapped path as it is', () => {
    expect(upstreamPagePath('/dashboard')).toBe('/dashboard')
    expect(upstreamPagePath('/services/intrusion-detection/policies')).toBe('/ui/ids/policy')
  })
})
