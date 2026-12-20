import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { effectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import fixture from '@/tests/fixtures/settings/core-firmware-upgradestatus.json'
import {
  FirmwareJobStatusSchema,
  FirmwareRunningSchema,
} from '@shared/zod/settings/updates/job.dto'
import { MAX_SILENT_POLLS, POLL_MAX, useFirmwareJobStore } from '../job'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** A firewall that behaves like FirmwareController and the scripts behind it. */
let firewall: {
  log: string
  /** A job holds the lock. */
  locked: boolean
  /** configd answers; without it the GUI answers, but emptily. */
  configd: boolean
  up: boolean
  /** What the POST answers. */
  answer: () => unknown
  /** What a started job does; without it the POST starts nothing. */
  job: (() => void) | null
}
let seconds = 0

const header = (request: string) =>
  `***GOT REQUEST TO ${request}***\nCurrently running OPNsense 26.7.7 at 10:00:${seconds++}`

/** A job takes the lock and starts its log. */
function begin(request: string) {
  firewall.locked = true
  firewall.log = header(request)
}
/** The job writes to its log, and ends if it wrote the marker. */
function write(line: string) {
  firewall.log += `\n${line}`
}
function finish() {
  write('***DONE***')
  firewall.locked = false
}

const httpError = (status: number, data: unknown = '') =>
  new AxiosError('failed', undefined, undefined, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const gets = (path: string) => vi.mocked(getJson).mock.calls.filter((c) => c[0] === path).length
const polls = () => gets('/core/firmware/upgradestatus')

/** Lets `n` polls happen at the slowest rate. */
const wait = (n = 1) => vi.advanceTimersByTimeAsync(n * POLL_MAX)

function upgradestatus(log: string) {
  if (!log) return { status: 'error', log }
  if (log.includes('***DONE***')) return { status: 'done', log }
  if (log.includes('***REBOOT***')) return { status: 'reboot', log }
  return { status: 'running', log }
}

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  firewall = {
    log: `${header('INSTALL')}\nold output\n***DONE***`,
    locked: false,
    configd: true,
    up: true,
    answer: () => ({ status: 'ok', msg_uuid: 'x' }),
    job: null,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation((path) => {
      if (!firewall.up) return Promise.reject(new AxiosError('Network Error'))
      if (path === '/core/firmware/running') {
        const state = firewall.locked ? 'busy' : 'ready'
        return Promise.resolve({ status: firewall.configd ? state : '' })
      }
      return Promise.resolve(upgradestatus(firewall.configd ? firewall.log : ''))
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(() => {
      if (!firewall.up) return Promise.reject(new AxiosError('Network Error'))
      // The lock refuses a second job without a word: the answer is the same.
      if (!firewall.locked) firewall.job?.()
      return new Promise((resolve) => resolve(firewall.answer()))
    })
})

afterEach(() => {
  try {
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1)
  } finally {
    // Even if that failed: the next spec must not start on fake timers.
    vi.useRealTimers()
  }
})

/** The store with a panel on the page. */
function followed() {
  const job = useFirmwareJobStore()
  return { job, unfollow: job.follow() }
}

describe('update and upgrade', () => {
  it.each([
    ['update', 'UPDATE', '/core/firmware/update', 'Updating the firmware'],
    ['upgrade', 'UPGRADE', '/core/firmware/upgrade', 'Upgrading the firmware'],
  ] as const)('starts the %s job and follows its log', async (action, request, path, title) => {
    const { job } = followed()
    firewall.job = () => begin(request)
    expect(await job.start(action)).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(path, {}, undefined, { retry: false })
    await wait()
    expect(job.status).toBe('running')
    expect(job.title).toEqual(rendersAs(title))
    finish()
    await wait()
    expect(job.status).toBe('done')
  })
})

describe('startIfIdle', () => {
  it('starts the job when no job runs', async () => {
    const { job, unfollow } = followed()
    await wait()
    firewall.job = () => begin('CHECK FOR UPDATES')
    expect(await job.startIfIdle('check')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/check', {}, undefined, {
      retry: false,
    })
    finish()
    await wait()
    expect(job.status).toBe('done')
    unfollow()
  })

  it('starts none while a job runs, and follows that one without an error', async () => {
    const { job, unfollow } = followed()
    await wait()
    // It starts after the page asked whether one runs.
    begin('INSTALL')
    expect(await job.startIfIdle('check')).toBe(false)
    await wait()
    expect(postJson).not.toHaveBeenCalled()
    expect(job.status).toBe('running')
    expect(job.error).toBeNull()
    finish()
    await wait()
    unfollow()
  })

  it('starts none, and says nothing, when the firewall does not answer', async () => {
    const job = useFirmwareJobStore()
    firewall.up = false
    expect(await job.startIfIdle('check')).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    expect(job.error).toBeNull()
    expect(job.status).toBe('idle')
  })
})

/** A followed store with an installation that the firewall runs. */
async function installing() {
  const { job, unfollow } = followed()
  firewall.job = () => begin('INSTALL')
  expect(await job.start('install', 'os-x')).toBe(true)
  await wait()
  expect(job.status).toBe('running')
  return { job, unfollow }
}

async function rebooting() {
  const { job } = followed()
  firewall.job = () => begin('REINSTALL')
  await job.start('reinstall', 'kernel')
  write('***REBOOT***')
  await wait()
  expect(job.status).toBe('rebooting')
  return job
}

describe('firmware job schemas', () => {
  it('reads the captured answer of a firewall that has run no job', () => {
    expect(FirmwareJobStatusSchema.parse(fixture)).toEqual({ status: 'error', log: '' })
  })
  it('takes an empty running state as no answer', () => {
    expect(FirmwareRunningSchema.safeParse({ status: '' }).success).toBe(false)
  })
})

describe('firmware job: starting', () => {
  it.each([
    [['check'], '/core/firmware/check', undefined, 'CHECK FOR UPDATES', 'Checking for updates'],
    [
      ['install', 'os-x'],
      '/core/firmware/install/{pkg_name}',
      'os-x',
      'INSTALL',
      'Installing os-x',
    ],
    [['remove', 'os-x'], '/core/firmware/remove/{pkg_name}', 'os-x', 'REMOVE', 'Uninstalling os-x'],
    [
      ['reinstall', 'curl'],
      '/core/firmware/reinstall/{pkg_name}',
      'curl',
      'REINSTALL',
      'Reinstalling curl',
    ],
    [['lock', 'curl'], '/core/firmware/lock/{pkg_name}', 'curl', 'LOCK', 'Locking curl'],
    [['unlock', 'curl'], '/core/firmware/unlock/{pkg_name}', 'curl', 'UNLOCK', 'Unlocking curl'],
    [
      ['sync_plugins'],
      '/core/firmware/sync_plugins',
      undefined,
      'SYNC',
      'Resolving plugin conflicts',
    ],
    [
      ['resync_plugins'],
      '/core/firmware/resync_plugins',
      undefined,
      'RESYNC',
      'Resetting plugin conflicts',
    ],
  ] as const)('runs %j to its end', async (request, path, name, word, title) => {
    const { job } = followed()
    firewall.job = () => begin(word)
    const started = job.start(...request)
    expect(job.status).toBe('starting')
    expect(job.busy).toBe(true)
    expect(await started).toBe(true)
    expect(vi.mocked(postJson).mock.calls).toEqual([
      [path, {}, name && { pkg_name: name }, { retry: false }],
    ])
    expect(job.title).toEqual(rendersAs(title))
    write('working')
    await wait()
    expect(job.status).toBe('running')
    expect(job.log).toContain('working')
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(job.error).toBeNull()
    expect(job.busy).toBe(false)
  })

  it('does not take the log of the job before for the new one', async () => {
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await job.start('install', 'os-x')
    await wait(3)
    expect(job.status).toBe('starting')
    expect(job.log).toBe('')
    expect(finished).not.toHaveBeenCalled()
    begin('INSTALL')
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(job.log).not.toContain('old output')
  })

  it('does not trust an empty look at the log that configd dropped', async () => {
    const { job } = followed()
    const answer = vi.mocked(getJson).getMockImplementation()!
    let dropped = false
    vi.mocked(getJson).mockImplementation((path, ...rest) => {
      if (path === '/core/firmware/upgradestatus' && !dropped) {
        dropped = true
        return Promise.resolve({ status: 'error', log: '' })
      }
      return answer(path, ...rest)
    })
    // The firewall starts nothing: the log stays the one of the job before.
    await job.start('install', 'os-x')
    await wait(3)
    expect(job.status).toBe('starting')
    expect(job.log).toBe('')
  })

  it('sees the first job since the firewall booted', async () => {
    firewall.log = ''
    const { job } = followed()
    firewall.job = () => begin('CHECK FOR UPDATES')
    await job.start('check')
    await wait()
    expect(job.status).toBe('running')
  })

  it('waits while the new log is still empty or only half a header', async () => {
    const { job } = followed()
    firewall.job = () => {
      firewall.locked = true
      firewall.log = ''
    }
    await job.start('install', 'os-x')
    await wait()
    expect(job.status).toBe('starting')
    firewall.log = '***GOT REQUEST TO INSTALL***'
    await wait()
    begin('INSTALL')
    await wait()
    expect(job.status).toBe('running')
    finish()
    await wait()
    expect(job.status).toBe('done')
  })

  it('says so when the firewall starts nothing', async () => {
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await job.start('check')
    await wait(20)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(rendersAs('The firewall did not start the job. Try again.'))
    expect(finished).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['failure', '', 'error (1)'])('reports the refusal "%s"', async (status) => {
    const { job } = followed()
    firewall.answer = () => ({ status })
    expect(await job.start('sync_plugins')).toBe(false)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(rendersAs('The firewall did not start the job. Try again.'))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reports a missing privilege', async () => {
    const { job } = followed()
    firewall.answer = () => Promise.reject(httpError(403))
    expect(await job.start('check')).toBe(false)
    expect(job.error).toEqual(
      rendersAs('Could not start the job. The API key lacks the privilege for this action.')
    )
  })

  it("shows the firewall's own message", async () => {
    const { job } = followed()
    firewall.answer = () => Promise.reject(httpError(500, { errorMessage: 'No space left' }))
    expect(await job.start('check')).toBe(false)
    expect(job.error).toEqual(rendersAs('No space left'))
  })

  it.each([
    ['times out', () => new AxiosError('timeout', AxiosError.ECONNABORTED)],
    ['ends in a proxy error', () => httpError(502)],
    [
      'gets no answer through the multi-admin proxy',
      () =>
        httpError(502, {
          code: 'firewall_unreachable',
          errorMessage: 'The firewall could not be reached.',
        }),
    ],
  ])('follows a job whose POST %s: it may have started', async (_, error) => {
    const { job } = followed()
    firewall.job = () => begin('INSTALL')
    firewall.answer = () => Promise.reject(error())
    expect(await job.start('install', 'os-x')).toBe(true)
    await wait()
    expect(job.status).toBe('running')
  })

  it.each([
    ['unreachable', () => (firewall.up = false), 'Check the connection to the firewall.', []],
    [
      'without configd',
      () => (firewall.configd = false),
      'The firewall sent an unexpected answer.',
      [['status']],
    ],
  ])('posts nothing to a firewall that is %s', async (_, breakIt, cause, logged) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const { job } = followed()
    breakIt()
    expect(await job.start('check')).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    expect(job.error).toEqual(rendersAs(`Could not start the job. ${cause}`))
    // Only an answer that is not as expected is logged.
    expect(log.mock.calls.map(([, paths]) => paths as unknown)).toEqual(logged)
  })
})

describe('firmware job: only one at a time', () => {
  const otherJob = rendersAs(
    'Another firmware job is running on the firewall, so yours was not started.'
  )

  it('ignores a second start here', async () => {
    const { job } = followed()
    firewall.job = () => begin('INSTALL')
    const first = job.start('install', 'os-x')
    expect(await job.start('remove', 'os-y')).toBe(false)
    expect(await first).toBe(true)
    await wait()
    expect(await job.start('remove', 'os-y')).toBe(false)
    expect(postJson).toHaveBeenCalledTimes(1)
    expect(job.title).toEqual(rendersAs('Installing os-x'))
  })

  it('says so when a start meets a lock that was busy only for a moment', async () => {
    const { job } = followed()
    await vi.advanceTimersByTimeAsync(0)
    vi.mocked(getJson).mockResolvedValueOnce({ status: 'busy' })
    expect(await job.start('install', 'os-x')).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    await wait(2)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(rendersAs('The firewall did not start the job. Try again.'))
    expect(job.busy).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('follows a job that another client runs instead of starting one', async () => {
    const { job } = followed()
    await wait()
    begin('UPDATE')
    expect(await job.start('install', 'os-x')).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    expect(job.error).toEqual(otherJob)
    expect(job.title).toEqual(rendersAs('Firmware job'))
    await wait()
    expect(job.status).toBe('running')
    expect(job.log).toContain('UPDATE')
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(job.error).toEqual(otherJob)
  })

  it('notices that another client was first, by the log', async () => {
    const { job } = followed()
    firewall.job = () => begin('UPDATE')
    await job.start('install', 'os-x')
    await wait()
    expect(job.status).toBe('running')
    expect(job.error).toEqual(otherJob)
    expect(job.title).toEqual(rendersAs('Firmware job'))
  })

  it('notices that another client was first, by the lock', async () => {
    const { job } = followed()
    firewall.job = () => (firewall.locked = true)
    await job.start('install', 'os-x')
    await wait(20)
    expect(job.status).toBe('running')
    expect(job.error).toEqual(otherJob)
  })

  it('starts the next job after one has ended', async () => {
    const { job } = await installing()
    finish()
    await wait()
    firewall.job = () => begin('LOCK')
    expect(await job.start('lock', 'curl')).toBe(true)
    expect(job.log).not.toContain('INSTALL')
    await wait()
    expect(job.log).toContain('LOCK')
  })
})

describe('firmware job: the page opens', () => {
  it('does not take the old log for a job when the lock was busy only for a moment', async () => {
    vi.mocked(getJson).mockResolvedValueOnce({ status: 'busy' })
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await wait(3)
    expect(job.status).toBe('idle')
    expect(job.title).toBeNull()
    expect(job.log).toBe('')
    expect(job.busy).toBe(false)
    expect(finished).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('still sees a job that ended between the question and the first look', async () => {
    const answer = vi.mocked(getJson).getMockImplementation()!
    let looks = 0
    vi.mocked(getJson).mockImplementation((path, ...rest) => {
      // The first look is the one of the page, the second is the poll's.
      if (path === '/core/firmware/upgradestatus' && ++looks === 2) {
        begin('UPDATE')
        finish()
      }
      return answer(path, ...rest)
    })
    vi.mocked(getJson).mockResolvedValueOnce({ status: 'busy' })
    const { job } = followed()
    await wait()
    expect(job.status).toBe('done')
    expect(job.log).toContain('UPDATE')
  })

  it('still ends a job that ended while the first look failed', async () => {
    begin('UPDATE')
    write('working')
    const answer = vi.mocked(getJson).getMockImplementation()!
    let calls = 0
    // 1: running, 2: the log at page open, 3: the first poll.
    vi.mocked(getJson).mockImplementation((path, ...rest) =>
      ++calls === 3 ? Promise.reject(new AxiosError('Network Error')) : answer(path, ...rest)
    )
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await vi.advanceTimersByTimeAsync(0)
    finish()
    await wait(2)
    expect(job.status).toBe('done')
    expect(job.log).toContain('UPDATE')
    expect(finished).toHaveBeenCalledTimes(1)
  })

  it('stays idle when no job runs, whatever the log says', async () => {
    const { job } = followed()
    await wait(5)
    expect(job.status).toBe('idle')
    expect(polls()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('follows a job that already runs', async () => {
    begin('UPDATE')
    write('working')
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await wait()
    expect(job.status).toBe('running')
    expect(job.log).toContain('working')
    expect(job.error).toBeNull()
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(finished).toHaveBeenCalledTimes(1)
  })

  it('does not take the finished log of the job before for the one that runs', async () => {
    firewall.locked = true
    const { job } = followed()
    await wait(2)
    expect(job.status).toBe('running')
    begin('UPDATE')
    await wait()
    expect(job.log).toContain('UPDATE')
  })

  it.each([401, 403])('stays idle when the firewall refuses the question (%i)', async (code) => {
    vi.mocked(getJson).mockRejectedValue(httpError(code))
    const { job } = followed()
    await wait(3)
    expect(job.status).toBe('idle')
    expect(job.busy).toBe(false)
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    ['unreachable', () => (firewall.up = false), () => (firewall.up = true)],
    ['without configd', () => (firewall.configd = false), () => (firewall.configd = true)],
  ])('finds the job that runs on a firewall that was %s at first', async (_, lose, find) => {
    begin('UPDATE')
    lose()
    const { job } = followed()
    await wait(10)
    expect(job.status).toBe('idle')
    expect(job.title).toBeNull()
    expect(job.reconnecting).toBe(true)
    // It is not known that no job runs.
    expect(job.busy).toBe(true)
    expect(await job.start('check')).toBe(false)
    find()
    await wait(2)
    expect(job.status).toBe('running')
    expect(job.reconnecting).toBe(false)
    expect(job.log).toContain('UPDATE')
  })

  it('stops asking once it knows that no job runs', async () => {
    firewall.up = false
    const { job } = followed()
    await wait(3)
    firewall.up = true
    await wait()
    expect(job.status).toBe('idle')
    expect(job.busy).toBe(false)
    expect(job.reconnecting).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops asking when the page is left, and asks again on the next', async () => {
    firewall.up = false
    const { job, unfollow } = followed()
    await wait(3)
    unfollow()
    expect(vi.getTimerCount()).toBe(0)
    expect(job.busy).toBe(false)
    begin('UPDATE')
    firewall.up = true
    job.follow()
    await wait()
    expect(job.status).toBe('running')
  })

  it('stops asking in the end, and says so', async () => {
    firewall.up = false
    const { job } = followed()
    const finished = vi.fn()
    job.onFinished(finished)
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(job.reconnecting).toBe(false)
    expect(job.error).toEqual(
      rendersAs(
        'The firewall did not answer, so it is not known whether a firmware job is running. Check the firewall, then reload this page.'
      )
    )
    expect(finished).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not disturb a start that comes before the answer', async () => {
    let answer: (value: unknown) => void = () => {}
    vi.mocked(getJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    const { job } = followed()
    firewall.job = () => begin('INSTALL')
    await job.start('install', 'os-x')
    answer({ status: 'busy' })
    await wait()
    expect(job.title).toEqual(rendersAs('Installing os-x'))
    expect(job.error).toBeNull()
  })
})

describe('firmware job: polling', () => {
  it('slows down while the log stands still, and speeds up again', async () => {
    const { job } = await installing()
    await wait(10)
    const before = polls()
    await vi.advanceTimersByTimeAsync(60_000)
    const slow = polls() - before
    expect(slow).toBeLessThanOrEqual(60_000 / POLL_MAX + 1)
    const ticker = setInterval(() => write('more'), 500)
    await wait()
    const middle = polls()
    await vi.advanceTimersByTimeAsync(60_000)
    clearInterval(ticker)
    expect(polls() - middle).toBeGreaterThan(slow * 2)
    expect(job.status).toBe('running')
  })

  it('never has two polls under way', async () => {
    await installing()
    const answer = vi.mocked(getJson).getMockImplementation()!
    let open = 0
    let most = 0
    vi.mocked(getJson).mockImplementation(async (...args) => {
      most = Math.max(most, ++open)
      await new Promise((resolve) => setTimeout(resolve, 8000))
      open--
      return answer(...args)
    })
    await wait(20)
    expect(most).toBe(1)
    vi.mocked(getJson).mockImplementation(answer)
    await wait(3)
  })

  it('stops when the job has ended', async () => {
    await installing()
    finish()
    await wait()
    const before = polls()
    await wait(10)
    expect(polls()).toBe(before)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('stops when nothing follows it, and goes on later', async () => {
    const { job, unfollow } = await installing()
    unfollow()
    unfollow()
    expect(vi.getTimerCount()).toBe(0)
    const before = polls()
    await wait(10)
    expect(polls()).toBe(before)
    expect(job.busy).toBe(true)
    finish()
    job.follow()
    await wait()
    expect(job.status).toBe('done')
    expect(job.title).toEqual(rendersAs('Installing os-x'))
  })

  it('drops the answer of a poll that was stopped', async () => {
    const { job, unfollow } = await installing()
    let answer: (value: unknown) => void = () => {}
    vi.mocked(getJson).mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    await wait()
    unfollow()
    answer(upgradestatus(`${firewall.log}\n***DONE***`))
    await wait()
    expect(job.status).toBe('running')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('goes on while one of two followers is left', async () => {
    const { job, unfollow } = await installing()
    job.follow()
    unfollow()
    finish()
    await wait()
    expect(job.status).toBe('done')
  })

  it('finishes a start whose page was left, once there is a follower again', async () => {
    const { job, unfollow } = followed()
    firewall.job = () => begin('INSTALL')
    const started = job.start('install', 'os-x')
    unfollow()
    job.follow()
    await started
    expect(job.status).not.toBe('done') // By the log of the job before.
    expect(job.log).not.toContain('old output')
    finish()
    await wait()
    expect(job.status).toBe('done')
  })
})

describe('firmware job: callbacks', () => {
  it('calls back each time a job ends, until unregistered', async () => {
    const { job } = await installing()
    const finished = vi.fn(() => expect(job.busy).toBe(false))
    const stop = job.onFinished(finished)
    finish()
    await wait()
    expect(finished).toHaveBeenCalledTimes(1)
    expect(await job.start('install', 'os-x')).toBe(true)
    await wait()
    expect(job.status).toBe('running')
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(finished).toHaveBeenCalledTimes(2)
    stop()
    expect(await job.start('install', 'os-x')).toBe(true)
    await wait()
    finish()
    await wait()
    expect(job.status).toBe('done')
    expect(finished).toHaveBeenCalledTimes(2)
  })

  it('calls every callback even if one throws, and logs the error', async () => {
    const { job } = await installing()
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('broken')
    job.onFinished(() => {
      throw error
    })
    const finished = vi.fn()
    job.onFinished(finished)
    finish()
    await wait()
    expect(finished).toHaveBeenCalledTimes(1)
    expect(logged.mock.calls.flat()).toContain(error)
    logged.mockRestore()
  })

  it('unregisters with the component that registered', async () => {
    const { job } = await installing()
    const finished = vi.fn()
    const scope = effectScope()
    scope.run(() => job.onFinished(finished))
    scope.stop()
    finish()
    await wait()
    expect(finished).not.toHaveBeenCalled()
  })
})

describe('firmware job: failure', () => {
  it('does not let the start of a later job shorten the header that is known', async () => {
    const { job } = await installing()
    write('mine')
    await wait()
    // Another job truncates the log and has written only its first line.
    firewall.log = '***GOT REQUEST TO INSTALL***'
    await wait()
    expect(job.log).toContain('mine')
    firewall.log = header('INSTALL')
    await wait()
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'The job is over, but its result is unknown: its output is no longer on the firewall.'
      )
    )
  })

  it('reports a job that died without finishing', async () => {
    const { job } = await installing()
    const finished = vi.fn()
    job.onFinished(finished)
    firewall.locked = false
    await wait(20)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs('The job stopped before it was finished. Check the output.')
    )
    expect(finished).toHaveBeenCalledTimes(1)
  })

  it('does not call a job dead that finishes just as its state is asked', async () => {
    const { job } = await installing()
    const answer = vi.mocked(getJson).getMockImplementation()!
    vi.mocked(getJson).mockImplementation((path, ...rest) => {
      if (path === '/core/firmware/running' && firewall.locked) finish()
      return answer(path, ...rest)
    })
    await wait(20)
    expect(job.status).toBe('done')
  })

  it('keeps following a silent job as long as it holds the lock', async () => {
    const { job } = await installing()
    await wait(MAX_SILENT_POLLS * 2)
    expect(job.status).toBe('running')
    expect(job.reconnecting).toBe(false)
  })

  it('stops when the API key may not read the state', async () => {
    const { job } = await installing()
    vi.mocked(getJson).mockRejectedValue(httpError(403))
    await wait()
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'Could not read the state of the job. The API key lacks the privilege for this action.'
      )
    )
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not stay busy for good when the half header never grows', async () => {
    const { job } = await installing()
    write('mine')
    await wait()
    firewall.log = '***GOT REQUEST TO INSTALL***'
    firewall.locked = false
    await wait(15)
    expect(job.status).toBe('failed')
    expect(job.busy).toBe(false)
  })

  it('does not report the result of a later job as its own', async () => {
    const { job } = await installing()
    write('mine')
    await wait()
    begin('REMOVE')
    finish()
    await wait()
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'The job is over, but its result is unknown: its output is no longer on the firewall.'
      )
    )
    expect(job.log).toContain('mine')
  })
})

describe('firmware job: lost connection', () => {
  it.each([
    ['network', () => (firewall.up = false), () => (firewall.up = true)],
    ['configd', () => (firewall.configd = false), () => (firewall.configd = true)],
  ])('survives a loss of the %s', async (_, lose, find) => {
    const { job } = await installing()
    write('some output')
    await wait()
    lose()
    await wait(10)
    expect(job.status).toBe('running')
    expect(job.reconnecting).toBe(true)
    expect(job.log).toContain('some output')
    find()
    await wait(2)
    expect(job.reconnecting).toBe(false)
    finish()
    await wait()
    expect(job.status).toBe('done')
  })

  it('does not mention a single failed poll', async () => {
    const { job } = await installing()
    vi.mocked(getJson).mockRejectedValueOnce(new AxiosError('Network Error'))
    await wait()
    expect(job.reconnecting).toBe(false)
    expect(job.status).toBe('running')
  })

  it('takes an answer that is not JSON for no answer', async () => {
    const { job } = await installing()
    vi.mocked(getJson).mockResolvedValueOnce('<html></html>')
    await wait()
    finish()
    await wait()
    expect(job.status).toBe('done')
  })

  it('gives up in the end and says that the result is unknown', async () => {
    const { job } = await installing()
    const finished = vi.fn()
    job.onFinished(finished)
    firewall.up = false
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(job.reconnecting).toBe(false)
    expect(job.error).toEqual(
      rendersAs(
        'The firewall did not come back in time, so the result is unknown. Check the firewall, then reload this page.'
      )
    )
    expect(finished).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('says that the firewall answered when it is the job that did not end', async () => {
    const job = await rebooting()
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'The job did not report its end in time, so its result is unknown. Check the output, then reload this page.'
      )
    )
  })

  it('keeps the log of the job before when it gives up asking', async () => {
    const { job, unfollow } = await installing()
    finish()
    await wait()
    unfollow()
    firewall.up = false
    job.follow()
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(job.log).toContain('INSTALL')
    expect(job.title).toEqual(rendersAs('Installing os-x'))
  })

  it('takes back the unanswered error once a later question is answered', async () => {
    const { job, unfollow } = await installing()
    finish()
    await wait()
    unfollow()
    firewall.up = false
    const second = job.follow()
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.error).not.toBeNull()
    second()
    firewall.up = true
    job.follow()
    await wait()
    expect(job.error).toBeNull()
    expect(job.status).toBe('done')
    expect(job.log).toContain('INSTALL')
  })

  it('takes back the first state after two give-ups', async () => {
    const { job, unfollow } = await installing()
    finish()
    await wait()
    unfollow()
    firewall.up = false
    for (let i = 0; i < 2; i++) {
      const stop = job.follow()
      await wait(MAX_SILENT_POLLS + 5)
      expect(job.status).toBe('failed')
      stop()
    }
    firewall.up = true
    job.follow()
    await wait()
    expect(job.status).toBe('done')
    expect(job.error).toBeNull()
    expect(job.log).toContain('INSTALL')
  })

  it('takes back the unanswered error when there was no job before', async () => {
    firewall.up = false
    const { job, unfollow } = followed()
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    unfollow()
    firewall.up = true
    job.follow()
    await wait()
    expect(job.status).toBe('idle')
    expect(job.error).toBeNull()
    expect(job.title).toBeNull()
    expect(job.busy).toBe(false)
  })

  it('gives up on a job that has not begun, too', async () => {
    const { job } = followed()
    await job.start('check')
    firewall.up = false
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not guess the result of a job that a reboot cut off', async () => {
    const { job } = await installing()
    const finished = vi.fn()
    job.onFinished(finished)
    firewall.up = false
    await wait(5)
    Object.assign(firewall, { up: true, log: '', locked: false })
    await wait(2)
    expect(job.status).toBe('failed')
    expect(job.error).toEqual(
      rendersAs(
        'The job is over, but its result is unknown: its output is no longer on the firewall.'
      )
    )
    expect(finished).toHaveBeenCalledTimes(1)
  })
})

describe('firmware job: reboot', () => {
  it('announces the reboot once', async () => {
    const reboots = vi.fn()
    bus.on('instance:reboot', reboots)
    onTestFinished(() => bus.off('instance:reboot', reboots))
    await rebooting()
    await wait(3)
    expect(reboots).toHaveBeenCalledOnce()
  })

  it('is over when the firewall answers again and its log is gone', async () => {
    const job = await rebooting()
    const finished = vi.fn()
    job.onFinished(finished)
    expect(job.busy).toBe(true)
    await wait(2)
    // Shutting down: configd goes first, then the GUI.
    firewall.configd = false
    await wait(2)
    expect(job.status).toBe('rebooting')
    firewall.up = false
    await wait(20)
    expect(job.status).toBe('rebooting')
    expect(job.reconnecting).toBe(false)
    // Starting: the GUI first, and /tmp with the log is empty.
    Object.assign(firewall, { up: true, log: '', locked: false })
    await wait(5)
    expect(job.status).toBe('rebooting')
    expect(finished).not.toHaveBeenCalled()
    firewall.configd = true
    await wait()
    expect(job.status).toBe('rebooted')
    expect(job.log).toContain('***REBOOT***')
    expect(finished).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is not over because the network was lost for a moment', async () => {
    const job = await rebooting()
    firewall.up = false
    await wait()
    firewall.up = true
    await wait(3)
    expect(job.status).toBe('rebooting')
  })

  it('is not over because of one empty answer', async () => {
    const job = await rebooting()
    vi.mocked(getJson).mockResolvedValueOnce({ status: 'error', log: '' })
    await wait(2)
    expect(job.status).toBe('rebooting')
  })

  it('is not claimed when the firewall could not reboot and the job went on', async () => {
    const job = await rebooting()
    const finished = vi.fn()
    job.onFinished(finished)
    finish() // Both markers are in the log now.
    await wait()
    expect(job.status).toBe('done')
    expect(job.log).toMatch(/REBOOT[^]*DONE/)
    expect(finished).toHaveBeenCalledTimes(1)
  })

  it('is not claimed either when that log is only seen at second sight', async () => {
    const job = await rebooting()
    finish()
    vi.mocked(getJson).mockResolvedValueOnce({ status: 'error', log: '' })
    await wait()
    expect(job.status).toBe('done')
  })

  it('is noticed in the 5 seconds between its announcement and the shutdown', async () => {
    const { job } = await installing()
    await wait(5)
    const seen = polls()
    while (polls() === seen) await vi.advanceTimersByTimeAsync(10)
    write('***REBOOT***')
    await vi.advanceTimersByTimeAsync(4900)
    firewall.up = false
    expect(job.status).toBe('rebooting')
  })

  it('is not over while the job still holds the lock', async () => {
    const job = await rebooting()
    firewall.log = ''
    await wait(5)
    expect(job.status).toBe('rebooting')
  })

  it('is over when the firewall has already run another job', async () => {
    const job = await rebooting()
    begin('CHECK FOR UPDATES')
    await wait()
    expect(job.status).toBe('rebooted')
    expect(job.log).toContain('REINSTALL')
  })

  it.each([
    ['never goes down', () => {}],
    ['never comes back', () => (firewall.up = false)],
    ['comes back without configd', () => (firewall.configd = false)],
  ])('gives up on a firewall that %s', async (_, happen) => {
    const job = await rebooting()
    happen()
    await wait(MAX_SILENT_POLLS + 5)
    expect(job.status).toBe('failed')
    expect(job.error).not.toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})
