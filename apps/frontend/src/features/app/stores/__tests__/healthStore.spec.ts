import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders, CanceledError } from 'axios'
import { getJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useHealthStore } from '../healthStore'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

const TIME = '/diagnostics/system/system_time'
const STATUS = '/core/system/status'
const time = { uptime: '00:01:00', loadavg: '0.1', datetime: 'now', config: 'then' }
const status = (booting = false) => ({
  metadata: { system: { status: 'OK', message: '', title: 'System' } },
  ...(booting && {
    subsystems: {
      systembooting: {
        title: 'System Booting',
        message: 'The system is currently booting.',
        status: 'WARNING',
        persistent: true,
        isBanner: true,
      },
    },
  }),
})

const answered = (code: number) =>
  new AxiosError(String(code), undefined, undefined, undefined, {
    status: code,
    statusText: '',
    headers: {},
    data: {},
    config: { headers: new AxiosHeaders() },
  })
const noAnswer = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)

/** The firewall: whether it answers, and whether it boots. */
let firewall: { up: boolean | AxiosError; booting: boolean }

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  setActivePinia(createPinia())
  bus.all.clear()
  firewall = { up: true, booting: false }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (firewall.up !== true) throw firewall.up === false ? noAnswer() : firewall.up
      if (path === TIME) return time
      if (path === STATUS) return status(firewall.booting)
      throw new Error(`unexpected ${path}`)
    })
})
afterEach(() => vi.useRealTimers())

const calls = (path: string) => vi.mocked(getJson).mock.calls.filter(([p]) => p === path)

describe('health store', () => {
  it('knows nothing before the first poll', () => {
    const health = useHealthStore()
    expect(health.isReachable).toBeNull()
    expect(health.lastHttpStatus).toBeNull()
    expect(health.lastSystemTime).toBeNull()
    expect(health.isSystemBooted).toBeNull()
  })

  it('asks for the time, and whether it booted once', async () => {
    const health = useHealthStore()
    await health.poll()
    expect(getJson).toHaveBeenCalledWith(TIME, undefined, undefined, {
      signal: expect.any(AbortSignal),
    })
    expect(health.isReachable).toBe(true)
    expect(health.lastHttpStatus).toBe(200)
    expect(health.lastSystemTime).toEqual(time)
    expect(health.isSystemBooted).toBe(true)

    await health.poll()
    expect(calls(STATUS)).toHaveLength(1)
  })

  it.each([
    ['no answer', noAnswer(), false, null],
    ['a gateway error', answered(502), false, 502],
    ['a timeout', new AxiosError('timeout', AxiosError.ETIMEDOUT), false, null],
    ['a lost session', answered(401), true, 401],
    ['a missing privilege', answered(403), true, 403],
  ])('takes %s for reachable: %s', async (_, error, reachable, code) => {
    firewall.up = error
    const health = useHealthStore()
    await health.poll()
    expect(health.isReachable).toBe(reachable)
    expect(health.lastHttpStatus).toBe(code)
  })

  it('checks again whether it booted after it was unreachable, and while it boots', async () => {
    const health = useHealthStore()
    await health.poll()
    firewall.up = false
    await health.poll()
    expect(health.isReachable).toBe(false)
    Object.assign(firewall, { up: true, booting: true })
    await health.poll()
    expect(health.isSystemBooted).toBe(false)
    await health.poll()
    expect(calls(STATUS)).toHaveLength(3)
    firewall.booting = false
    await health.poll()
    expect(health.isSystemBooted).toBe(true)
    await health.poll()
    expect(calls(STATUS)).toHaveLength(4)
  })

  const alone = (flag: 'resent' | 'tooSlow' | 'timedOut') =>
    new AxiosError('timeout', AxiosError.ETIMEDOUT, { headers: new AxiosHeaders(), [flag]: true })

  it.each(['resent', 'tooSlow', 'timedOut'] as const)(
    'does not take the firewall for away when only its poll got no answer (%s)',
    async (flag) => {
      const health = useHealthStore()
      await health.poll()
      firewall.up = alone(flag)
      await health.poll()
      expect(health.isReachable).toBe(true)
      expect(health.lastHttpStatus).toBeNull()
    }
  )

  it('does not take the firewall for back on such a poll while an outage is on', async () => {
    const health = useHealthStore()
    await health.poll()
    bus.emit('api:unreachable', { cause: 'timeout' })
    firewall.up = alone('resent')
    await health.poll()
    expect(health.isReachable).toBe(false)
  })

  it('tells when the last answered poll was sent, whatever its status', async () => {
    const health = useHealthStore()
    await health.poll()
    expect(health.lastAnsweredSentAt).toBe(1_000_000)
    vi.setSystemTime(1_030_000)
    firewall.up = answered(403)
    await health.poll()
    expect(health.lastAnsweredSentAt).toBe(1_030_000)
    vi.setSystemTime(1_060_000)
    firewall.up = alone('tooSlow')
    await health.poll()
    expect(health.lastAnsweredSentAt).toBe(1_030_000)
  })

  it('does not overlap polls', async () => {
    const health = useHealthStore()
    await Promise.all([health.poll(), health.poll()])
    expect(calls(TIME)).toHaveLength(1)
  })

  it('polls again after an outage when a poll sent during it is still under way', async () => {
    const health = useHealthStore()
    let fail!: (error: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
    const stale = health.poll()
    bus.emit('api:restored')
    fail(noAnswer())
    await stale
    await vi.waitFor(() => expect(health.isReachable).toBe(true))
  })

  it('takes an outage for a firewall that is away, and asks again whether it booted after it', async () => {
    const health = useHealthStore()
    await health.poll()
    bus.emit('api:unreachable', { cause: 'unreachable' })
    expect(health.isReachable).toBe(false)
    expect(health.lastHttpStatus).toBeNull()
    firewall.booting = true
    bus.emit('api:restored')
    expect(health.isReachable).toBe(true)
    await vi.waitFor(() => expect(health.isSystemBooted).toBe(false))
  })

  it('polls on its own once an outage is over', async () => {
    useHealthStore()
    bus.emit('api:restored')
    await vi.waitFor(() => expect(calls(TIME)).toHaveLength(1))
  })
})

describe('health store: reboot', () => {
  function listen() {
    const up = vi.fn()
    const changed = vi.fn()
    bus.on('instance:up', up)
    bus.on('system:changed', changed)
    return { up, changed }
  }

  it('takes a poll without an answer for the firewall going down, also when it failed alone', async () => {
    const health = useHealthStore()
    await health.poll()
    bus.emit('instance:reboot')
    firewall.up = new AxiosError('timeout', AxiosError.ETIMEDOUT, {
      headers: new AxiosHeaders(),
      resent: true,
    })
    await health.poll()
    expect(health.isReachable).toBe(false)
  })

  it('is back once it went down, answers and has booted', async () => {
    const health = useHealthStore()
    const { up, changed } = listen()
    await health.poll()
    bus.emit('instance:reboot')
    expect(health.rebootPending).toBe(true)

    // It keeps answering for a moment after it accepted.
    await health.poll()
    expect(getJson).toHaveBeenLastCalledWith(TIME, undefined, undefined, {
      timeout: 2500,
      signal: expect.any(AbortSignal),
    })
    firewall.up = false
    await health.poll()
    Object.assign(firewall, { up: true, booting: true })
    await health.poll()
    expect(up).not.toHaveBeenCalled()

    firewall.booting = false
    await health.poll()
    expect(up).toHaveBeenCalledOnce()
    expect(changed).toHaveBeenCalledOnce()
    expect(health.rebootPending).toBe(false)

    await health.poll()
    expect(up).toHaveBeenCalledOnce()
  })

  it('takes an outage for the reboot having happened, while its poll waits', async () => {
    const health = useHealthStore()
    const { up } = listen()
    await health.poll()
    bus.emit('instance:reboot')
    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const waiting = health.poll()
    bus.emit('api:unreachable', { cause: 'timeout' })
    expect(up).not.toHaveBeenCalled()
    bus.emit('api:restored')
    answer(time)
    await waiting
    expect(up).toHaveBeenCalledOnce()
  })

  it('gives up a poll under way when the reboot comes, and what it says', async () => {
    const health = useHealthStore()
    await health.poll()
    vi.mocked(getJson).mockImplementationOnce(
      (_path, _params, _query, options) =>
        new Promise((_, reject) =>
          options?.signal?.addEventListener('abort', () => reject(new CanceledError()))
        )
    )
    const stale = health.poll()
    bus.emit('instance:reboot')
    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const next = health.poll()
    expect(getJson).toHaveBeenLastCalledWith(
      TIME,
      undefined,
      undefined,
      expect.objectContaining({ timeout: 2500 })
    )
    await stale
    expect(health.isReachable).toBe(true)
    // The new one is still the one under way: another does not overlap it.
    const joined = health.poll()
    answer(time)
    await Promise.all([next, joined])
    expect(calls(TIME)).toHaveLength(3)
  })

  it('takes the booting banner alone for the reboot having happened', async () => {
    const health = useHealthStore()
    const { up } = listen()
    bus.emit('instance:reboot')
    firewall.booting = true
    await health.poll()
    firewall.booting = false
    await health.poll()
    expect(up).toHaveBeenCalledOnce()
  })

  it('takes a firewall never seen down for back after 45 seconds, as upstream', async () => {
    const health = useHealthStore()
    const { up } = listen()
    await health.poll()
    bus.emit('instance:reboot')
    vi.advanceTimersByTime(44_999)
    await health.poll()
    expect(up).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    await health.poll()
    expect(up).toHaveBeenCalledOnce()
  })

  it('waits until the status can be read again, e.g. after logging in again', async () => {
    const health = useHealthStore()
    const { up } = listen()
    bus.emit('instance:reboot')
    firewall.up = false
    await health.poll()
    firewall.up = answered(401)
    await health.poll()
    expect(health.isReachable).toBe(true)
    expect(health.isSystemBooted).toBeNull()
    await health.poll()
    expect(up).not.toHaveBeenCalled()

    firewall.up = true
    await health.poll()
    expect(up).toHaveBeenCalledOnce()
  })

  it('sends nothing for a reboot that nobody announced', async () => {
    const health = useHealthStore()
    const { up } = listen()
    await health.poll()
    firewall.up = false
    await health.poll()
    Object.assign(firewall, { up: true, booting: true })
    await health.poll()
    expect(health.isSystemBooted).toBe(false)
    firewall.booting = false
    await health.poll()
    expect(health.isSystemBooted).toBe(true)
    expect(up).not.toHaveBeenCalled()
  })
})
