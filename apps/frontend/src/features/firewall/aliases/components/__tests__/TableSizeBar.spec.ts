import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { useAliasesStore } from '../../stores/aliases'
import TableSizeBar from '../TableSizeBar.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const failed = [expect.stringContaining('Could not load the table entries.')]

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue({ size: 1000, used: 600 })
})

async function mountBar() {
  const wrapper = mount(TableSizeBar, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

describe('TableSizeBar', () => {
  it('says why in its place when its first load fails', async () => {
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    const wrapper = await mountBar()
    expect(shownErrors(wrapper)).toEqual(failed)
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
  })

  it('says so in place of earlier numbers too, until a load works', async () => {
    const wrapper = await mountBar()
    const bar = () => wrapper.get('[role="progressbar"]')
    expect(shownErrors(wrapper)).toEqual([])
    expect(bar().isVisible()).toBe(true)

    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await useAliasesStore().tableSize.load()
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual(failed)
    expect(bar().isVisible()).toBe(false)

    vi.mocked(getJson).mockResolvedValue({ size: 1000, used: 700 })
    await useAliasesStore().tableSize.load()
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('70% (700 of 1,000)')
  })
})
