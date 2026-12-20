import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))

import { useStatisticsStore } from '../statistics'

describe('statistics store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('loads a section as its tree, from under its name', async () => {
    api.getJson.mockResolvedValue({ memory: { states: 199700, frags: 5000 } })
    const { sections } = useStatisticsStore()
    await sections.memory.load()
    expect(api.getJson).toHaveBeenCalledWith('/diagnostics/firewall/pf_statistics/{section}', {
      section: 'memory',
    })
    expect(sections.memory.data).toEqual([
      { value: '/states', title: 'states: 199,700' },
      { value: '/frags', title: 'frags: 5,000' },
    ])
    expect(sections.info.data).toBeNull()
  })

  it("fails on an answer that isn't the section's", async () => {
    api.getJson.mockResolvedValue('')
    const { sections } = useStatisticsStore()
    await sections.info.load()
    expect(sections.info.error).not.toBeNull()
  })
})
