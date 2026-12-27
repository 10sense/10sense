import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { getJson } from '@/lib/api'
import StatisticsView from '../StatisticsView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const answers: Record<string, unknown> = {
  info: {
    info: {
      'state-table': { searches: { total: 734, rate: 73.4 } },
      counters: { match: { total: 70 } },
    },
  },
  memory: { memory: { states: 199700 } },
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (_path, params) => answers[String(params?.section)])
})

async function mountView(section = 'info') {
  const wrapper = mount(StatisticsView, {
    props: { section: section as 'info' },
    attachTo: document.body,
    global: { plugins: [createPinia()] },
  })
  await flushPromises()
  return wrapper
}

const titles = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper
    .findAll('.v-treeview-item .v-list-item-title')
    // A search hides what doesn't match by a class, its CSS not loaded here.
    .filter((title) => title.isVisible() && !title.element.closest('.v-treeview-item--filtered'))
    .map((title) => title.text())

describe('StatisticsView', () => {
  it('loads its section, the tree closed', async () => {
    const wrapper = await mountView()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/pf_statistics/{section}', {
      section: 'info',
    })
    expect(titles(wrapper)).toEqual(['state-table', 'counters'])
  })

  it('searches names and values, opening the way to what matches until cleared', async () => {
    const wrapper = await mountView()
    await wrapper.get('input').setValue('73.4')
    await flushPromises()
    expect(titles(wrapper)).toEqual(['state-table', 'searches', 'rate: 73.4'])
    await wrapper.get('input').setValue('nothing like it')
    await flushPromises()
    expect(wrapper.text()).toContain('Nothing matches the search.')
    await wrapper.get('input').setValue('')
    // Its rows leave with the closing animation.
    await vi.waitFor(() => expect(titles(wrapper)).toEqual(['state-table', 'counters']))
  })

  it('loads another tab’s section once, its search new', async () => {
    const wrapper = await mountView()
    await wrapper.get('input').setValue('match')
    await wrapper.setProps({ section: 'memory' as 'info' })
    await flushPromises()
    expect(titles(wrapper)).toEqual(['states: 199,700'])
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('')
    await wrapper.setProps({ section: 'info' })
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
  })

  it('loads the section again on refresh', async () => {
    const wrapper = await mountView()
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
  })
})
