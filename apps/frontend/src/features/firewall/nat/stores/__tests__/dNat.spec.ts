import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useDNatStore } from '../dNat'

describe('destination NAT store', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({ rows: [] })
  })

  it('reads a rule as on unless disabled, and its description from descr', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        { uuid: 'a-1', disabled: '0', sequence: '1', prio_group: '400000', descr: 'Web' },
        { uuid: 'a-2', disabled: '1', sequence: '2', prio_group: '400000', descr: '' },
        {
          uuid: 'automatic_pf_1',
          disabled: '0',
          prio_group: '100000',
          descr: 'Anti-lockout',
          is_automatic: true,
        },
      ],
    })
    const { list } = useDNatStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/d_nat/search_rule', undefined)
    expect(list.rows).toMatchObject([
      { id: 'a-1', enabled: true, description: 'Web' },
      { id: 'a-2', enabled: false, description: '' },
      { id: 'automatic_pf_1', enabled: true, automatic: true, rank: 1 },
    ])
  })

  it('turns rules on one request each, as disabled = 0, and leaves it to apply', async () => {
    const { apply, toggle } = useDNatStore()
    api.postJson.mockResolvedValue({ result: 'Enabled' })
    expect(await toggle.run(['a-1', 'a-2'], true)).toBe(true)
    expect(api.postJson.mock.calls).toEqual([
      ['/firewall/d_nat/toggle_rule/{uuid}/{disabled}', {}, { uuid: 'a-1', disabled: '0' }],
      ['/firewall/d_nat/toggle_rule/{uuid}/{disabled}', {}, { uuid: 'a-2', disabled: '0' }],
    ])
    expect(apply.pending).toBe(true)

    api.postJson.mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(api.postJson).toHaveBeenLastCalledWith('/firewall/d_nat/apply', {}, undefined, {
      timeout: 120_000,
    })
  })

  it('turns a rule off as disabled = 1, and stops at one the firewall does not know', async () => {
    const { apply, toggle } = useDNatStore()
    api.postJson.mockResolvedValueOnce({ result: 'failed' })
    expect(await toggle.run(['gone', 'a-2'], false)).toBe(false)
    expect(api.postJson.mock.calls).toEqual([
      ['/firewall/d_nat/toggle_rule/{uuid}/{disabled}', {}, { uuid: 'gone', disabled: '1' }],
    ])
    expect(apply.pending).toBe(false)
  })

  it('leaves the rules toggled to apply when a later one is refused', async () => {
    const { apply, toggle } = useDNatStore()
    api.postJson
      .mockResolvedValueOnce({ result: 'Disabled', changed: true })
      .mockResolvedValueOnce({ result: 'failed' })
    expect(await toggle.run(['a-1', 'gone'], false)).toBe(false)
    expect(apply.pending).toBe(true)
  })
})
