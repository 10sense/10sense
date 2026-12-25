import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import CategoryDetail from '../CategoryDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/firewall/categories'
const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
/** The requests that save or remove; the live checks post too. */
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ category: { color: 'ff0000', name: 'web', auto: '0' } })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function openDrawer(id?: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(CategoryDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const field = (name: string) =>
  document.querySelector<HTMLInputElement>(`#firewall-category-${name}`)!
const label = (name: string) =>
  document.querySelector(`label[for="firewall-category-${name}"]`)?.textContent?.trim()

describe('CategoryDetail', () => {
  it("shows a category in upstream's fields: color, name, automatic", async () => {
    await openDrawer('c1')
    expect(getJson).toHaveBeenCalledWith('/firewall/category/get_item/{uuid}', { uuid: 'c1' })
    expect(['color', 'name', 'auto'].map(label)).toEqual(['Color', 'Name*(required)', 'Automatic'])
    expect(field('color').value).toBe('ff0000')
    expect(field('name').value).toBe('web')
    expect(field('auto').checked).toBe(false)
  })

  it('saves the colour without #, and closes', async () => {
    const { path } = await openDrawer('c1')
    field('color').value = '00ff00'
    field('color').dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/category/set_item/{uuid}',
        { category: { color: '00ff00', name: 'web', auto: '0' } },
        { uuid: 'c1' },
      ],
    ])
    expect(path()).toBe(list)
  })

  it('adds a category without an id', async () => {
    await openDrawer()
    expect(getJson).toHaveBeenCalledWith('/firewall/category/get_item')
    expect(document.querySelector('.detail-drawer h2')?.textContent).toBe('New category')
  })
})
