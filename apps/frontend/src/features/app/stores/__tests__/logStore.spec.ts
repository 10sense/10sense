import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { postJson } from '@/lib/api'
import { useLogStore } from '../logStore'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
}))
const post = vi.mocked(postJson)

beforeEach(() => {
  setActivePinia(createPinia())
  post.mockReset()
})

describe('logs', () => {
  it('reads the newest entries of a service, and how many the file holds', async () => {
    post.mockResolvedValueOnce({
      rows: [
        {
          timestamp: '2026-12-10T21:14:47',
          severity: 'Error',
          process_name: 'kea-dhcp4',
          pid: '123',
          rnum: 1,
          line: ' DHCP4_CONFIG_LOAD_FAIL configuration error',
        },
      ],
      total_rows: 6000,
    })
    const log = useLogStore().log('kea')
    await log.list.load()
    expect(post).toHaveBeenCalledWith(
      '/diagnostics/log/{module}/{scope}',
      {},
      { module: 'core', scope: 'kea' }
    )
    expect(log.list.rows).toEqual([
      {
        id: '1',
        time: Date.parse('2026-12-10T21:14:47'),
        severity: 'Error',
        process: 'kea-dhcp4',
        pid: '123',
        message: 'DHCP4_CONFIG_LOAD_FAIL configuration error',
      },
    ])
    expect(log.total).toBe(6000)
  })

  it('keeps one log per scope', () => {
    const store = useLogStore()
    expect(store.log('kea')).toBe(store.log('kea'))
    expect(store.log('kea')).not.toBe(store.log('system'))
  })
})
