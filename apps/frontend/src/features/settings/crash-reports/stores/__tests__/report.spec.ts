import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { useCrashReportStore } from '../report'

// Nothing here may reach a firewall: submitting sends the report to the developers.
vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const answer = (detected: '0' | '1') => ({
  detected,
  can_submit: '1',
  email: 'admin@example.com',
  report: [{ title: 'PHP Errors', content: 'boom' }],
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(answer('1'))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

describe('crash report store', () => {
  it('fills an empty email with the address of the report, and keeps a typed one', async () => {
    const store = useCrashReportStore()
    await store.load()
    expect(store.email).toBe('admin@example.com')

    store.email = 'me@example.com'
    await store.load()
    expect(store.email).toBe('me@example.com')
  })

  it('does not bring back a removed address when the report does not load again', async () => {
    const store = useCrashReportStore()
    await store.load()
    store.email = ''
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    await store.submit.run()
    expect(store.report.error).not.toBeNull()
    expect(store.email).toBe('')
  })

  it.each([
    ['submit', 'submitted'],
    ['dismiss', 'dismissed'],
  ] as const)('reads the report again after %s', async (action, outcome) => {
    const store = useCrashReportStore()
    await store.load()
    vi.mocked(getJson).mockResolvedValue(answer('0'))
    expect(await store[action].run()).toBe(true)
    expect(getJson).toHaveBeenCalledTimes(2)
    expect(store.report.data?.detected).toBe('0')
    expect(store.outcome).toBe(outcome)
  })
})
