import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import { MAX_SILENT_POLLS, useFirmwareJobStore } from '../job'

// The job store on the real API client: only the network is fake. Its polls wait
// through an outage, so it learns from the outage that the firewall is away.

const network = vi.hoisted(() => ({ send: vi.fn<(config: unknown) => Promise<unknown>>() }))
// Before lib/api creates its client, which takes the adapter over.
vi.mock('axios', async (importOriginal) => {
  const original = await importOriginal<typeof import('axios')>()
  original.default.defaults.adapter = (config) => network.send(config) as never
  return original
})

let up: boolean
let locked: boolean
let log: string
let posts: string[]
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  setActivePinia(createPinia())
  bus.all.clear()
  up = true
  locked = false
  log = ''
  posts = []
  network.send.mockReset().mockImplementation(async (sent) => {
    const config = sent as InternalAxiosRequestConfig
    if (!up) throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    let data: unknown = {}
    if (config.method === 'post') {
      posts.push(config.url!)
      locked = true
      log = '***GOT REQUEST TO UPDATE***\nat 10:00\noutput'
      data = { status: 'ok' }
    } else if (config.url === '/core/firmware/running') {
      data = { status: locked ? 'busy' : 'ready' }
    } else if (config.url === '/core/firmware/upgradestatus') {
      const state = log.includes('***REBOOT***') ? 'reboot' : log ? 'running' : 'error'
      data = { status: state, log }
    }
    return { status: 200, statusText: '', headers: {}, config, data }
  })
})

afterEach(async () => {
  // The client outlives the test: end its outage.
  up = true
  await tick(10_000)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function updating() {
  const job = useFirmwareJobStore()
  job.follow()
  await tick(0)
  expect(await job.start('update')).toBe(true)
  await tick(5000)
  expect(job.status).toBe('running')
  return job
}

describe('a firmware job and an outage', () => {
  it('sees a reboot through, from the firewall going away to its coming back', async () => {
    const job = await updating()
    const reboot = vi.fn()
    const unreachable = vi.fn()
    bus.on('instance:reboot', reboot)
    bus.on('api:unreachable', unreachable)
    log += '\n***REBOOT***'
    await tick(3000)
    expect(job.status).toBe('rebooting')
    expect(reboot).toHaveBeenCalledOnce()

    up = false
    await tick(120_000)
    expect(unreachable).toHaveBeenCalledOnce()
    expect(job.status).toBe('rebooting')
    expect(job.reconnecting).toBe(false)

    up = true
    locked = false
    log = ''
    await tick(10_000)
    expect(job.status).toBe('rebooted')
  })

  it('goes on after the web GUI restarted, and says that it reconnects only when that takes long', async () => {
    const job = await updating()
    up = false
    await tick(6000)
    expect(job.reconnecting).toBe(false)
    await tick(15_000)
    expect(job.reconnecting).toBe(true)
    up = true
    await tick(10_000)
    expect(job.reconnecting).toBe(false)
    expect(job.status).toBe('running')
  })

  it('gives up on a firewall that does not come back', async () => {
    const job = await updating()
    up = false
    await tick((MAX_SILENT_POLLS + 5) * 5000)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'The firewall did not come back in time, so the result is unknown. Check the firewall, then reload this page.'
      )
    )
    // The poll that waited is answered now: it changes nothing any more.
    up = true
    await tick(10_000)
    expect(job.status).toBe('failed')
  })

  it('does not start a job later that was asked for while the firewall was away', async () => {
    const job = useFirmwareJobStore()
    job.follow()
    await tick(0)
    up = false
    const started = job.start('update')
    await tick(0)
    expect(await started).toBe(false)
    expect(job.status).toBe('failed')
    up = true
    await tick(20_000)
    expect(posts).toEqual([])
  })

  it('finds out whether a job runs once the firewall answers', async () => {
    up = false
    const job = useFirmwareJobStore()
    job.follow()
    await tick(1000)
    expect(job.busy).toBe(true)
    up = true
    await tick(5000)
    expect(job.busy).toBe(false)
    expect(job.status).toBe('idle')
  })
})
