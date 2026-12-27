import { beforeEach, describe, expect, it, vi } from 'vitest'
import { postJson } from '@/lib/api'
import { useLogStore, type Log, type LogQuery } from '../logStore'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
}))
const post = vi.mocked(postJson)

interface Line {
  timestamp: string
  severity: string
  process_name: string
  pid: string
  line: string
}
interface Asked {
  rowCount: number
  current: number
  searchPhrase: string
  severity?: string[]
}

/** The firewall's log, oldest first. */
let lines: Line[] = []
/** Adds lines; `text` gets the line's number, by default its message. */
function write(count: number, text = (n: number) => `line ${n}`, process = 'kea-dhcp4') {
  for (let i = 0; i < count; i++) {
    const n = lines.length
    lines.push({
      timestamp: `2026-12-10T21:00:${String(Math.floor(n / 4) % 60).padStart(2, '0')}`,
      severity: n % 10 === 0 ? 'Error' : 'Notice',
      process_name: process,
      pid: '1',
      line: text(n),
    })
  }
}

/** Pages as upstream's queryLog.py: newest first, page 2 begins with the last row of page 1. */
function answer({ rowCount, current, searchPhrase, severity }: Asked) {
  const words = searchPhrase.toLowerCase().split(' ').filter(Boolean)
  const offset = (current - 1) * rowCount
  const rows: (Line & { rnum: number })[] = []
  let total = 0
  for (let i = lines.length - 1; i >= 0 && total <= offset + rowCount; i--) {
    const line = lines[i]!
    const raw = `${line.process_name} ${line.line}`.toLowerCase()
    if (!words.every((word) => raw.includes(word))) continue
    if (severity && !severity.includes(line.severity)) continue
    total++
    if (rows.length < rowCount && total >= offset) rows.push({ ...line, rnum: lines.length - i })
  }
  return { rows, total_rows: total }
}

const all: LogQuery = { search: '', severity: '' }
const messages = (log: Log) => log.rows.map((row) => row.message)
const written = (from: number, to = lines.length) =>
  lines.slice(from, to).map((line) => line.line.trim())
const lastAsked = () => post.mock.calls.at(-1)![1] as unknown as Asked

beforeEach(() => {
  lines = []
  post.mockReset()
  post.mockImplementation(async (_path, body) => answer(body as unknown as Asked))
})

async function open(count: number) {
  write(count)
  const log = useLogStore().log('kea')
  await log.load(all)
  return log
}

describe('load', () => {
  it('holds the newest entries, the oldest of them first', async () => {
    const log = await open(250)
    expect(post).toHaveBeenCalledWith(
      '/diagnostics/log/{module}/{scope}',
      { rowCount: 100, current: 1, searchPhrase: '' },
      { module: 'core', scope: 'kea' },
      { timeout: 120_000, signal: expect.any(AbortSignal) }
    )
    expect(messages(log)).toEqual(written(150))
    expect(log.rows.at(-1)).toMatchObject({
      time: Date.parse(lines.at(-1)!.timestamp),
      severity: 'Notice',
      process: 'kea-dhcp4',
      pid: '1',
    })
    expect(log.reach).toBe('more')
    expect(log.empty).toBe(false)
  })

  it('has the firewall search and filter', async () => {
    const log = await open(500)
    await log.load({ search: ' 10 LINE ', severity: 'Error' })
    expect(lastAsked()).toMatchObject({ searchPhrase: '10 LINE', severity: ['Error'] })
    expect(messages(log)).toEqual([
      'line 10',
      'line 100',
      'line 110',
      'line 210',
      'line 310',
      'line 410',
    ])
    expect(log.reach).toBe('start')
  })

  it('guards a search that starts with a dash, and drops the requests of the one before', async () => {
    const log = await open(5)
    const { signal } = post.mock.calls.at(-1)![3]!
    await log.load({ search: '-> x', severity: '' })
    expect(lastAsked().searchPhrase).toBe(' -> x')
    expect(signal!.aborted).toBe(true)
  })

  it('tells an empty log from a search without matches', async () => {
    const log = useLogStore().log('kea')
    expect(log.empty).toBeNull()
    await log.load(all)
    expect(log.empty).toBe(true)
    write(5)
    await log.load({ search: 'nothing', severity: '' })
    expect(log.rows).toEqual([])
    expect(log.empty).toBe(false)
  })

  it('says why it failed, and a poll tries again', async () => {
    write(5)
    const log = useLogStore().log('kea')
    post.mockRejectedValueOnce(new Error('no'))
    await log.load(all)
    expect(log.error?.[0]).toEqual({ key: 'app.log.errors.load' })
    await log.poll()
    expect(log.error).toBeNull()
    expect(log.rows).toHaveLength(5)
  })

  it('keeps one log per scope and process', () => {
    const store = useLogStore()
    expect(store.log('kea')).toBe(store.log('kea'))
    expect(store.log('kea')).not.toBe(store.log('system'))
    expect(store.log('kea')).not.toBe(store.log('kea', 'core', 'kea-dhcp6'))
  })
})

describe('poll', () => {
  it('adds the new entries at the end, and the others keep their ids', async () => {
    const log = await open(250)
    const ids = log.rows.map((row) => row.id)
    write(3)
    await log.poll()
    expect(messages(log)).toEqual(written(150))
    expect(log.rows.slice(0, 100).map((row) => row.id)).toEqual(ids)
    const { rows } = log
    await log.poll()
    expect(log.rows).toBe(rows)
  })

  it('asks for more when the newest page does not reach what it holds', async () => {
    const log = await open(250)
    write(700)
    await log.poll()
    expect(lastAsked()).toMatchObject({ rowCount: 1000, current: 1 })
    expect(messages(log)).toEqual(written(150))
  })

  it.each([
    ['too many new entries', () => write(1200)],
    ['a log that was cleared', () => (lines = [])],
    ['a log that was cleared and written to', () => ((lines = []), write(20, (n) => `after ${n}`))],
  ])('leaves the entries and says it is behind: %s', async (_, change) => {
    const log = await open(250)
    const { rows } = log
    change()
    await log.poll()
    expect(log.behind).toBe(true)
    expect(log.rows).toBe(rows)
    await log.load(all)
    expect(log.behind).toBe(false)
    expect(messages(log)).toEqual(written(Math.max(0, lines.length - 100)))
  })

  it('loads again after a failed load, also when it was behind', async () => {
    const log = await open(250)
    write(1200)
    await log.poll()
    expect(log.behind).toBe(true)
    post.mockRejectedValueOnce(new Error('no'))
    await log.load(all)
    expect(log.error).not.toBeNull()
    await log.poll()
    expect(log.error).toBeNull()
    expect(log.behind).toBe(false)
    expect(messages(log)).toEqual(written(lines.length - 100))
  })

  it('keeps the entries when it fails', async () => {
    const log = await open(250)
    post.mockRejectedValueOnce(new Error('no'))
    await log.poll()
    expect(log.refreshError?.[0]).toEqual({ key: 'app.log.errors.refresh' })
    expect(log.error).toBeNull()
    expect(log.rows).toHaveLength(100)
    await log.poll()
    expect(log.refreshError).toBeNull()
  })

  it('does not add to another search the entries of the one before', async () => {
    const log = await open(250)
    write(3)
    let release = () => {}
    post.mockImplementationOnce(async (_path, body) => {
      const old = answer(body as unknown as Asked)
      await new Promise<void>((resolve) => (release = resolve))
      return old
    })
    const polled = log.poll()
    await log.load({ search: 'line 7', severity: '' })
    const found = messages(log)
    release()
    await polled
    expect(messages(log)).toEqual(found)
  })
})

describe('loadOlder', () => {
  it('reaches the start of the log, with every entry once', async () => {
    const log = await open(1234)
    let last = log.rows[0]!.id
    while (log.reach === 'more') {
      const added = await log.loadOlder()
      if (added > 0) expect(log.rows[added]!.id).toBe(last)
      last = log.rows[0]!.id
    }
    expect(log.reach).toBe('start')
    expect(messages(log)).toEqual(written(0))
    expect(log.rows.every((row, i) => i === 0 || row.id > log.rows[i - 1]!.id)).toBe(true)
  })

  it('stops at 5000 entries', async () => {
    const log = await open(5400)
    while (log.reach === 'more') await log.loadOlder()
    expect(log.reach).toBe('limit')
    expect(log.rows.length).toBeGreaterThanOrEqual(5000)
    expect(messages(log)).toEqual(written(lines.length - log.rows.length))
  })

  it('finds its place after entries that no poll has added', async () => {
    const log = await open(1000)
    write(350)
    expect(await log.loadOlder()).toBeGreaterThan(0)
    expect(messages(log)).toEqual(written(1000 - log.rows.length, 1000))
  })

  it('gets past any number of entries that no poll has added', async () => {
    const log = await open(1000)
    write(12_000)
    let added = 0
    for (let retries = 0; added === 0 && retries < 5; retries++) added = await log.loadOlder()
    expect(added).toBeGreaterThan(0)
    expect(log.olderError).toBeNull()
    expect(messages(log)).toEqual(written(1000 - log.rows.length, 1000))
  })

  it('asks for nothing while another search loads', async () => {
    const log = await open(500)
    const loading = log.load({ search: 'line', severity: '' })
    const { length } = post.mock.calls
    expect(await log.loadOlder()).toBe(0)
    expect(post).toHaveBeenCalledTimes(length)
    await loading
  })

  it('keeps the entries when it fails, and can be tried again', async () => {
    const log = await open(250)
    post.mockRejectedValueOnce(new Error('no'))
    expect(await log.loadOlder()).toBe(0)
    expect(log.olderError?.[0]).toEqual({ key: 'app.log.errors.older' })
    expect(log.rows).toHaveLength(100)
    await log.loadOlder()
    expect(log.olderError).toBeNull()
    expect(log.rows.length).toBeGreaterThan(100)
  })

  it('gives up on a log that was cleared', async () => {
    const log = await open(250)
    lines = []
    write(5, (n) => `after ${n}`)
    await log.loadOlder()
    expect(log.olderError).toEqual([{ key: 'app.log.errors.older' }])
  })
})

describe('the log of one process', () => {
  it('leaves out the others, also those that name it', async () => {
    write(150, (n) => `radvd ${n}`, 'radvd')
    write(150, () => 'restarted radvd', 'config')
    const log = useLogStore().log('system', 'core', 'radvd')
    await log.load({ search: 'RADVD', severity: '' })
    expect(lastAsked().searchPhrase).toBe('radvd RADVD')
    expect(log.rows).toEqual([])
    while (log.reach === 'more') await log.loadOlder()
    expect(messages(log)).toEqual(written(0, 150))
  })

  it('goes on past any number of entries of others', async () => {
    write(5, (n) => `radvd ${n}`, 'radvd')
    write(2500, (n) => `restarted radvd ${n}`, 'config')
    const log = useLogStore().log('system', 'core', 'radvd')
    await log.load(all)
    while (log.reach === 'more') {
      await log.loadOlder()
      expect(log.olderError).toBeNull()
    }
    expect(messages(log)).toEqual(written(0, 5))
  })

  it('is empty when only others name it', async () => {
    write(150, () => 'restarted radvd', 'config')
    const log = useLogStore().log('system', 'core', 'radvd')
    await log.load(all)
    expect(log.empty).toBe(false)
    while (log.reach === 'more') await log.loadOlder()
    expect(log.empty).toBe(true)
  })
})

it('loses and repeats nothing while the log grows, bursts of the same line included', async () => {
  let seed = 7
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647
    return seed % below
  }
  const same = () => `text ${random(4)}`
  for (let run = 0; run < 6; run++) {
    lines = []
    write(100 + random(2500), same)
    const log = useLogStore().log(`run ${run}`)
    await log.load(all)
    let end = lines.length
    for (let step = 0; step < 40 && !log.behind; step++) {
      write([0, 1, 3, 40, 150][random(5)]!, same)
      if (random(2)) {
        await log.poll()
        end = lines.length
      } else if (log.reach === 'more') await log.loadOlder()
      expect(messages(log)).toEqual(written(end - log.rows.length, end))
      if (log.reach === 'start') expect(log.rows).toHaveLength(end)
    }
  }
})
