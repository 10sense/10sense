import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import fixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import AuthoritiesView from '../AuthoritiesView.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const path = '/settings/certificates/authorities'

beforeEach(() => {
  vi.mocked(postSearch).mockReset().mockResolvedValue(fixture)
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(AuthoritiesView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('AuthoritiesView', () => {
  it('lists the authorities with their issuer and the date they end', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.get('caption').text()).toBe('Certificate authorities')
    const headers = wrapper.findAll('thead th')
    expect(headers.map((th) => th.text())).toEqual(['Description', 'Issuer', 'Valid to'])
    expect(headers.every((th) => th.attributes('scope') === 'col')).toBe(true)
    const rows = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([
      ['Lab CA', 'Self-signed', expect.stringMatching(/2035/)],
      ['Lab intermediate', 'Lab CA', expect.stringMatching(/2030/)],
      // Its issuer is not in the list, and the firewall gave no date.
      ['Partner CA', 'Not in this list', '–'],
    ])
    expect(wrapper.get('tbody th').attributes('scope')).toBe('row')
  })

  it('opens an authority from its row and its link', async () => {
    const { wrapper, router } = await mountView()
    const row = wrapper.findAll('tbody tr')[1]!
    const id = fixture.rows[1]!.uuid
    expect(row.get('a').attributes('href')).toBe(`${path}/edit/${id}`)
    await row.findAll('td')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/edit/${id}`)
  })

  it('has "Add authority" and no Save', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add authority')
    expect(add?.attributes('href')).toBe(`${path}/create`)
    expect(wrapper.findAll('button').some((b) => b.text() === 'Save')).toBe(false)
  })

  it('says that there are none', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('No certificate authorities.')
  })

  it('says why the list could not be loaded, and loads it on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    // Inline above the list, not as a toast.
    expect(errors()).toEqual([])
    const alert = wrapper.findAll('[role="alert"]').find((a) => a.text() !== '')!
    expect(alert.text()).toContain('Could not load the authorities.')
    expect(wrapper.text()).not.toContain('No certificate authorities.')
    expect(wrapper.find('table').exists()).toBe(false)

    await alert
      .findAll('button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(fixture.rows.length)
    expect(wrapper.text()).not.toContain('Could not load the authorities.')
  })
})
