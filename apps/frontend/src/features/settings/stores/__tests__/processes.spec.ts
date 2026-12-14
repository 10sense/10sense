import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendersAs } from '@/tests/messages'
import activityFixture from '@/tests/fixtures/settings/diagnostics-activity-get_activity.json'
import { getJson } from '@/lib/api'
import { ActivitySchema } from '@shared/zod/settings/activity/processes.dto'
import { useProcessesStore } from '../activity/processes'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const thread = (over: Record<string, string>) => ({
  C: '0',
  PID: '100',
  THR: '1',
  USERNAME: 'root',
  PRI: '20',
  NICE: '0',
  SIZE: '1M',
  RES: '1M',
  STATE: 'select',
  TIME: '0:01',
  WCPU: '0.00%',
  COMMAND: 'x',
  ...over,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(activityFixture)
})

describe('activity schema', () => {
  it('parses the captured answer', () => {
    const parsed = ActivitySchema.parse(activityFixture)
    expect(parsed.details).toHaveLength(activityFixture.details.length)
    expect(parsed.headers).toHaveLength(activityFixture.headers.length)
  })

  it('needs a thread id but tolerates the other columns missing', () => {
    expect(ActivitySchema.parse({ details: [{ THR: '5' }] }).details[0]).toMatchObject({
      THR: '5',
      PID: '',
      COMMAND: '',
    })
    expect(() => ActivitySchema.parse({ details: [{ PID: '5' }] })).toThrow()
  })
})

describe('processes store', () => {
  it('has one row per thread of the capture, keyed by the thread id, in the firewall order', async () => {
    const store = useProcessesStore()
    await store.list.load()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/activity/get_activity')
    expect(store.list.rows.map((r) => r.id)).toEqual(activityFixture.details.map((r) => r.THR))
    expect(new Set(store.list.rows.map((r) => r.id)).size).toBe(298)
    expect(store.list.rows[0]).toEqual({
      id: '100003',
      pid: '11',
      user: 'root',
      cpu: '98.20%',
      command: '[idle]',
      priority: '199',
      nice: 'ki31',
      size: '0B',
      resident: '16K',
      state: 'RUN',
      core: '0',
      time: '35.7H',
    })
    expect(store.summary).toEqual(activityFixture.headers)
  })

  it('keeps a repeated PID as distinct rows', async () => {
    vi.mocked(getJson).mockResolvedValue({
      headers: [],
      details: [thread({ THR: '1' }), thread({ THR: '2' })],
    })
    const store = useProcessesStore()
    await store.list.load()
    expect(store.list.rows.map((r) => [r.pid, r.id])).toEqual([
      ['100', '1'],
      ['100', '2'],
    ])
  })

  it('keeps the first of a repeated thread id', async () => {
    vi.mocked(getJson).mockResolvedValue({
      headers: [],
      details: [thread({ COMMAND: 'a' }), thread({ COMMAND: 'b' })],
    })
    const store = useProcessesStore()
    await store.list.load()
    expect(store.list.rows.map((r) => r.command)).toEqual(['a'])
  })

  it('shows a thread without a PID as it is', async () => {
    vi.mocked(getJson).mockResolvedValue({ headers: [], details: [thread({ PID: '' })] })
    const store = useProcessesStore()
    await store.list.load()
    expect(store.list.rows[0]!.pid).toBe('')
  })

  it('keeps the rows and the summary while it loads again', async () => {
    const store = useProcessesStore()
    await store.list.load()
    vi.mocked(getJson).mockReturnValue(new Promise(() => undefined))
    void store.list.load()
    expect(store.list.loading).toBe(true)
    expect(store.list.rows).toHaveLength(298)
    expect(store.summary).toHaveLength(6)
  })

  it('does not let a slow load overwrite a newer one', async () => {
    const store = useProcessesStore()
    let slow: (value: unknown) => void = () => undefined
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (slow = resolve)))
    const first = store.list.load()
    vi.mocked(getJson).mockResolvedValueOnce({
      headers: ['new'],
      details: [thread({ THR: '9' })],
    })
    await store.list.load()
    slow({ headers: ['old'], details: [thread({ THR: '8' })] })
    await first
    expect(store.list.rows.map((r) => r.id)).toEqual(['9'])
    expect(store.summary).toEqual(['new'])
  })

  it('reports a failure and keeps what it had', async () => {
    const store = useProcessesStore()
    await store.list.load()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await store.list.load()
    expect(store.list.error?.[0]).toEqual(rendersAs('Could not load the processes.'))
    expect(store.list.loading).toBe(false)
    expect(store.list.rows).toHaveLength(298)
  })

  it('reports the null that the controller answers when the script fails', async () => {
    vi.mocked(getJson).mockResolvedValue(null)
    const store = useProcessesStore()
    await store.list.load()
    expect(store.list.error?.[0]).toEqual(rendersAs('Could not load the processes.'))
    expect(store.isLoaded).toBe(false)
  })
})
