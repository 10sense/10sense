import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import CategoriesView from '../CategoriesView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [
        { uuid: 'c1', name: 'web', auto: '0', color: 'ff0000' },
        { uuid: 'c2', name: 'vpn', auto: '1', color: '' },
      ],
    })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/categories')
  const wrapper = mount(CategoriesView, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return { wrapper, router }
}

const cells = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((cell) => cell.text()))

describe('CategoriesView', () => {
  it("lists the categories as upstream's grid does: colour, name, automatic", async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Firewall categories')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Color',
      'Name',
      'Automatic',
    ])
    expect(cells(wrapper)).toEqual([
      ['', 'web', 'No'],
      ['', 'vpn', 'Yes'],
    ])
    const dots = wrapper.findAll('tbody .v-icon')
    expect(dots.map((dot) => dot.attributes('aria-label'))).toEqual(['ff0000'])
    expect(wrapper.get('tbody [role="rowheader"] a').attributes('href')).toBe(
      '/firewall/categories/edit/c1'
    )
  })

  it('searches by name', async () => {
    const { wrapper } = await mountView()
    await wrapper.get('input[type="search"], .v-text-field input').setValue('vp')
    expect(cells(wrapper).map(([, name]) => name)).toEqual(['vpn'])
  })

  it('offers to add a category, and to import and export them as CSV', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add category')
    expect(add?.attributes('href')).toBe('/firewall/categories/create')
    const labels = wrapper.findAll('button').map((b) => b.attributes('aria-label'))
    expect(labels).toEqual(expect.arrayContaining(['Import CSV', 'Export as CSV']))
    expect(wrapper.text()).not.toContain('Apply')
  })
})
