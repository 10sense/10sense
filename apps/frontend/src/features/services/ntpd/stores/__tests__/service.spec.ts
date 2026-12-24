import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { useNtpdServiceStore } from '../service'

vi.mock('@/lib/api', () => ({
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

const row = (running: number) => ({
  id: 'ntpd',
  name: 'ntpd',
  description: 'Ntpd',
  running,
  locked: 0,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

describe('the ntpd service', () => {
  it('reads its state from the core service list', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...row(0), id: 'ntpdate' }, row(1)] })
    const { status } = useNtpdServiceStore()
    await status.load()
    expect(postSearch).toHaveBeenCalledWith('/core/service/search', { searchPhrase: 'ntpd' })
    expect(status.data).toBe('running')
  })

  it('is disabled when the firewall does not list it (no time servers)', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const { status } = useNtpdServiceStore()
    await status.load()
    expect(status.data).toBe('disabled')
  })

  it('restarts through the core service commands, then reads the state again', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [row(1)] })
    const { control } = useNtpdServiceStore()
    await control.run('restart')
    expect(postJson).toHaveBeenCalledWith(
      '/core/service/restart/{name}',
      {},
      { name: 'ntpd' },
      expect.objectContaining({ timeout: 120_000 })
    )
    expect(postSearch).toHaveBeenCalled()
    expect(control.status).toBe('running')
  })
})
