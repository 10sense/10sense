import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendersAs } from '@/tests/messages'
import memoryFixture from '@/tests/fixtures/settings/diagnostics-system-memory.json'
import { getJson } from '@/lib/api'
import { MemorySchema } from '@shared/zod/settings/activity/memory.dto'
import { useMemoryStore } from '../activity/memory'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const answer = (types: unknown[] | undefined, zones: unknown[] | undefined) => ({
  vmstat: {
    ...(types && { 'malloc-statistics': { memory: types } }),
    ...(zones && { 'memory-zone-statistics': { zone: zones } }),
  },
})
const type = (over: Record<string, unknown> = {}) => ({
  type: 'temp',
  'in-use': 2,
  'memory-use': 100,
  requests: 5,
  size: [16, 32],
  ...over,
})
const zone = (over: Record<string, unknown> = {}) => ({
  name: 'mbuf',
  size: 256,
  limit: 0,
  used: 10,
  free: 2,
  requests: 7,
  fail: 0,
  sleep: 0,
  xdomain: 0,
  ...over,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(memoryFixture)
})

describe('memory schema', () => {
  it('parses the captured answer', () => {
    const lists = MemorySchema.parse(memoryFixture).vmstat
    expect(lists?.['malloc-statistics']?.memory).toHaveLength(205)
    expect(lists?.['memory-zone-statistics']?.zone).toHaveLength(209)
  })

  it('turns a value that is not a number into unknown, never NaN', () => {
    const parsed = MemorySchema.parse(
      answer([type({ 'in-use': '12', 'memory-use': '12K', requests: null, size: [16, 'x'] })], [])
    )
    expect(parsed.vmstat?.['malloc-statistics']?.memory?.[0]).toMatchObject({
      'in-use': 12,
      'memory-use': undefined,
      requests: undefined,
      size: [16, undefined],
    })
  })
})

describe('memory schema, missing keys', () => {
  it('needs only the name of a row', () => {
    const parsed = MemorySchema.parse(answer([{ type: 'x' }], [{ name: 'z' }]))
    const row = parsed.vmstat?.['malloc-statistics']?.memory?.[0]
    expect(row).toMatchObject({ type: 'x', size: [] })
    expect(row?.['in-use']).toBeUndefined()
  })
})

describe('memory store', () => {
  it('has a row per type and per zone of the capture, in the firewall order', async () => {
    const store = useMemoryStore()
    await store.list.load()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/system/memory')
    const types = memoryFixture.vmstat['malloc-statistics'].memory
    expect(store.list.rows.map((r) => r.name)).toEqual(types.map((r) => r.type))
    expect(new Set(store.list.rows.map((r) => r.id)).size).toBe(205)
    expect(store.list.rows[0]).toEqual({
      id: 'CAM I/O Scheduler',
      name: 'CAM I/O Scheduler',
      inUse: 1,
      memoryUse: 128,
      requests: 1,
      sizes: [128],
    })
    expect(store.zones).toHaveLength(209)
    expect(store.zones[0]).toEqual({
      id: 'kstack_cache',
      name: 'kstack_cache',
      itemSize: 16384,
      limit: 0,
      used: 326,
      free: 58,
      requests: 436075,
      failures: 0,
    })
    expect(store.isLoaded).toBe(true)
  })

  it('computes the totals from the items: bytes of the types, item size times used for zones', async () => {
    const store = useMemoryStore()
    await store.list.load()
    const types = memoryFixture.vmstat['malloc-statistics'].memory
    const zones = memoryFixture.vmstat['memory-zone-statistics'].zone
    expect(store.totals.types).toBe(types.reduce((sum, r) => sum + r['memory-use'], 0))
    expect(store.totals.types).toBe(91_502_896)
    expect(store.totals.zones).toBe(zones.reduce((sum, r) => sum + r.size * r.used, 0))
    expect(store.totals.zones).toBe(1_706_268_902)
  })

  it('keeps both zones named "vm pgcache" as distinct rows', async () => {
    const store = useMemoryStore()
    await store.list.load()
    const ids = store.zones.filter((z) => z.name === 'vm pgcache').map((z) => z.id)
    expect(ids).toEqual(['vm pgcache', 'vm pgcache#2'])
    expect(new Set(store.zones.map((z) => z.id)).size).toBe(209)
  })

  it('gives a type with an empty or repeated name an id of its own', async () => {
    vi.mocked(getJson).mockResolvedValue(
      answer(
        [type({ type: '' }), type({ type: 'a' }), type({ type: 'a' }), type({ type: 'a#2' })],
        []
      )
    )
    const store = useMemoryStore()
    await store.list.load()
    expect(store.list.rows.map((r) => r.id)).toEqual(['#', 'a', 'a#2', 'a#2#2'])
    expect(store.list.rows[0]!.name).toBe('')
  })

  it('reads the shape upstream describes: lists at the top, `name` for the type', async () => {
    vi.mocked(getJson).mockResolvedValue({
      'malloc-statistics': { memory: [type({ type: undefined, name: 'temp' })] },
      'memory-zone-statistics': { zone: [zone()] },
    })
    const store = useMemoryStore()
    await store.list.load()
    expect(store.list.rows.map((r) => r.name)).toEqual(['temp'])
    expect(store.zones).toHaveLength(1)
  })

  it('makes a total unknown, not partial or 0, when a value or a list is missing', async () => {
    vi.mocked(getJson).mockResolvedValue(
      answer([type(), type({ 'memory-use': 'many' })], [zone(), zone({ used: undefined })])
    )
    const store = useMemoryStore()
    await store.list.load()
    expect(store.totals).toEqual({ types: undefined, zones: undefined })
    expect(store.list.rows[1]!.memoryUse).toBeUndefined()

    vi.mocked(getJson).mockResolvedValue(answer(undefined, [zone()]))
    await store.list.load()
    expect(store.totals).toEqual({ types: undefined, zones: 2560 })
    expect(store.list.rows).toEqual([])
  })

  it('totals empty lists as 0', async () => {
    vi.mocked(getJson).mockResolvedValue(answer([], []))
    const store = useMemoryStore()
    await store.list.load()
    expect(store.totals).toEqual({ types: 0, zones: 0 })
  })

  it('keeps the rows and zones while it loads again', async () => {
    const store = useMemoryStore()
    await store.list.load()
    vi.mocked(getJson).mockReturnValue(new Promise(() => undefined))
    void store.list.load()
    expect(store.list.loading).toBe(true)
    expect(store.list.rows).toHaveLength(205)
    expect(store.zones).toHaveLength(209)
  })

  it('does not let a slow load overwrite a newer one', async () => {
    const store = useMemoryStore()
    let slow: (value: unknown) => void = () => undefined
    vi.mocked(getJson).mockReturnValueOnce(new Promise((resolve) => (slow = resolve)))
    const first = store.list.load()
    vi.mocked(getJson).mockResolvedValueOnce(
      answer([type({ type: 'new' })], [zone({ name: 'new' })])
    )
    await store.list.load()
    slow(answer([type({ type: 'old' })], [zone({ name: 'old' })]))
    await first
    expect(store.list.rows.map((r) => r.name)).toEqual(['new'])
    expect(store.zones.map((z) => z.name)).toEqual(['new'])
  })

  it('reports a failure and keeps what it had', async () => {
    const store = useMemoryStore()
    await store.list.load()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await store.list.load()
    expect(store.list.error?.[0]).toEqual(rendersAs('Could not load the memory statistics.'))
    expect(store.list.loading).toBe(false)
    expect(store.list.rows).toHaveLength(205)
    expect(store.totals.types).toBe(91_502_896)
  })

  it.each([[[]], [null]])(
    'reports the answer %j, which has no statistics, as a failure',
    async (body) => {
      vi.mocked(getJson).mockResolvedValue(body)
      const store = useMemoryStore()
      await store.list.load()
      expect(store.list.error?.[0]).toEqual(rendersAs('Could not load the memory statistics.'))
      expect(store.isLoaded).toBe(false)
    }
  )
})
