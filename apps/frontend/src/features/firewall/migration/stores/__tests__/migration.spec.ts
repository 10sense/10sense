import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))
vi.mock('@/lib/download', async (actual) => ({
  ...(await actual<typeof import('@/lib/download')>()),
  downloadFile: vi.fn(),
}))

import { downloadFile } from '@/lib/download'
import { useMigrationStore } from '../migration'

const counts: Record<string, number> = {
  '/firewall/migration/count_rules': 2,
  '/firewall/migration/count_outbound': 0,
}

describe('migration store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.getJson.mockImplementation(async (path: string) => ({ status: 'ok', count: counts[path] }))
  })

  it('counts the legacy rules of each kind, and names the kinds with some left', async () => {
    const store = useMigrationStore()
    expect(store.pending).toEqual([])
    await store.loadCounts()
    expect(store.kinds.rules.count.data).toBe(2)
    expect(store.kinds.outbound.count.data).toBe(0)
    expect(store.pending).toEqual(['rules'])
  })

  it('exports the legacy rules as CSV', async () => {
    const store = useMigrationStore()
    expect(await store.kinds.outbound.exportCsv.run()).toBe(true)
    expect(downloadFile).toHaveBeenCalledWith('/firewall/migration/download_outbound', undefined, {
      fallbackName: 'legacy-outbound-nat.csv',
    })
  })

  it('removes the legacy rules, and counts them again', async () => {
    api.postJson.mockResolvedValue({ status: 'ok' })
    const store = useMigrationStore()
    expect(await store.kinds.rules.remove.run()).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/migration/flush', {})
    expect(api.getJson).toHaveBeenCalledWith('/firewall/migration/count_rules')
  })

  it('fails a removal the firewall refuses', async () => {
    api.postJson.mockResolvedValue({ status: 'failed' })
    const store = useMigrationStore()
    expect(await store.kinds.outbound.remove.run()).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/migration/flush_outbound', {})
  })
})
