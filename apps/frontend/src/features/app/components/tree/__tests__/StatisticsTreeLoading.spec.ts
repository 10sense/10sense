import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { dataSlice } from '@/store/slices'
import { httpError } from '@/tests/apiErrors'
import { shownErrors } from '@/tests/shownErrors'
import type { StatisticsNode } from '../statisticsTree'
import StatisticsTree from '../StatisticsTree.vue'

enableAutoUnmount(afterEach)

function tab(title: string) {
  const fetch = vi.fn(async (): Promise<StatisticsNode[]> => [{ value: title, title }])
  return { fetch, slice: dataSlice({ loadFailed: msg('app.interfaces.load_failed'), fetch }) }
}

it('loads a tab once, and again when it is shown after a refresh that failed', async () => {
  const one = tab('One')
  const other = tab('Other')
  const wrapper = mount(StatisticsTree, {
    props: { slice: one.slice, label: 'Statistics' },
    attachTo: document.body,
  })
  const show = async ({ slice }: typeof one) => {
    await wrapper.setProps({ slice })
    await flushPromises()
  }
  await flushPromises()
  await show(other)
  await show(one)
  expect(one.fetch).toHaveBeenCalledOnce()
  expect(other.fetch).toHaveBeenCalledOnce()

  one.fetch.mockRejectedValueOnce(httpError(500))
  await one.slice.load()
  await flushPromises()
  expect(shownErrors()).toHaveLength(1)
  expect(wrapper.text()).toContain('One')

  await show(other)
  await show(one)
  expect(one.fetch).toHaveBeenCalledTimes(3)
  expect(shownErrors()).toEqual([])
})
