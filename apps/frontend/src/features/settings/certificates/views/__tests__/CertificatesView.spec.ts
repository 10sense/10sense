import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postSearch } from '@/lib/api'
import caListFixture from '@/tests/fixtures/settings/trust-cert-ca_list.json'
import fixture from '@/tests/fixtures/settings/trust-cert-search.handmade.json'
import CertificatesView from '../CertificatesView.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const path = '/settings/certificates/certificates'

beforeEach(() => {
  vi.mocked(postSearch).mockReset().mockResolvedValue(fixture)
  vi.mocked(getJson).mockReset().mockResolvedValue(structuredClone(caListFixture))
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(CertificatesView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('CertificatesView', () => {
  it('lists the certificates with their issuer and the date they end', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.get('caption').text()).toBe('Certificates')
    const headers = wrapper.findAll('thead th')
    expect(headers.map((th) => th.text())).toEqual(['Description', 'Issuer', 'Valid to'])
    expect(headers.every((th) => th.attributes('scope') === 'col')).toBe(true)
    const rows = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([
      ['Web GUI TLS certificate', 'froggleca', expect.stringMatching(/2027/)],
      ['Self-signed sample', 'Self-signed', expect.stringMatching(/2030/)],
      ['Imported sample', 'Not in this list', '–'],
    ])
  })

  it('opens a certificate from its row', async () => {
    const { wrapper, router } = await mountView()
    const row = wrapper.findAll('tbody tr')[1]!
    const id = fixture.rows[1]!.uuid
    expect(row.get('a').attributes('href')).toBe(`${path}/edit/${id}`)
    await row.findAll('td')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/edit/${id}`)
  })

  it('offers to add a certificate, and has no Save', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add certificate')
    expect(add?.attributes('href')).toBe(`${path}/create`)
    expect(wrapper.findAll('button').some((b) => b.text() === 'Save')).toBe(false)
  })

  it('says so when there are no certificates', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [], rowCount: 0, total: 0, current: 1 })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('No certificates.')
  })

  it('says why it could not load, and loads on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    // Inline above the list, not as a toast.
    expect(errors()).toEqual([])
    const alert = wrapper.findAll('[role="alert"]').find((a) => a.text() !== '')!
    expect(alert.text()).toContain('Could not load the certificates.')
    expect(wrapper.text()).not.toContain('No certificates.')
    expect(wrapper.find('table').exists()).toBe(false)

    await alert
      .findAll('button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tbody tr').length).toBeGreaterThan(0)
    expect(wrapper.text()).not.toContain('Could not load the certificates.')
  })
})
