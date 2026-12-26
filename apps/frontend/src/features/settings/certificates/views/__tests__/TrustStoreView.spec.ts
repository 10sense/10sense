import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import fixture from '@/tests/fixtures/settings/trust-settings-get.json'
import { verified } from '@/tests/saveButton'
import TrustStoreView from '../TrustStoreView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.mocked(getJson).mockReset().mockResolvedValue(fixture)
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/trust/settings/set' ? { result: 'saved' } : { status: 'ok' }
    )
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/certificates/trust-store')
  const wrapper = mount(TrustStoreView, {
    attachTo: document.body,
    global: {
      plugins: [createPinia(), router],
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return wrapper
}
type View = Awaited<ReturnType<typeof mountView>>

/** The checkbox that a `<label>` with this text belongs to. */
function checkbox(wrapper: View, label: string) {
  const found = wrapper.findAll('label').find((el) => el.text() === label)
  if (!found) throw new Error(`no label "${label}"`)
  return wrapper.get<HTMLInputElement>(`input[type="checkbox"][id="${found.attributes('for')}"]`)
}

/** Texts of the elements that describe a control. */
const descriptions = (wrapper: View, el: { attributes(name: string): string | undefined }) =>
  (el.attributes('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => wrapper.get(`[id="${id}"]`).text())

/** Submits the form once the firewall has checked the last edit. */
async function save(wrapper: View) {
  await verified()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('Certificates / Trust store', () => {
  it('shows one card with its fields in order', async () => {
    const wrapper = await mountView()
    const cards = wrapper.findAll('fieldset.section-card')
    expect(cards.map((card) => card.get(':scope > h2').text())).toEqual(['Trust settings'])
    expect(cards[0]?.findAll('label').map((el) => el.text())).toEqual([
      'Store intermediate certificates',
      'Fetch certificate revocation lists',
    ])
  })

  it('has one Save button', async () => {
    const wrapper = await mountView()
    const buttons = wrapper.findAll('button').filter((b) => b.text() === 'Save')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]?.attributes('type')).toBe('submit')
    // Loaded, there is nothing to save yet.
    expect(buttons[0]?.attributes('aria-disabled')).toBe('true')
    await checkbox(wrapper, 'Fetch certificate revocation lists').setValue(true)
    await verified()
    expect(buttons[0]?.attributes('aria-disabled')).toBeUndefined()
    expect(buttons[0]?.attributes('disabled')).toBeUndefined()
  })

  it.each([
    ['Store intermediate certificates', /^Allow locally defined intermediate .* in the chain\.$/],
    ['Fetch certificate revocation lists', /^Schedule an hourly job .* the trust store\.$/],
  ])('describes "%s" with its help', async (label, help) => {
    const wrapper = await mountView()
    expect(descriptions(wrapper, checkbox(wrapper, label))).toEqual([expect.stringMatching(help)])
  })

  // One at a time: the two must not be mixed up.
  it.each([
    ['Store intermediate certificates', { store_intermediate_certs: '1', fetch_crls: '0' }],
    ['Fetch certificate revocation lists', { store_intermediate_certs: '0', fetch_crls: '1' }],
  ])('saves "%s"', async (label, trust) => {
    const wrapper = await mountView()
    await checkbox(wrapper, label).setValue(true)
    await save(wrapper)
    expect(postJson).toHaveBeenCalledWith('/trust/settings/set', { trust })
  })

  it('shows what the firewall has', async () => {
    vi.mocked(getJson).mockResolvedValue({ trust: { ...fixture.trust, fetch_crls: '1' } })
    const wrapper = await mountView()
    expect(checkbox(wrapper, 'Store intermediate certificates').element.checked).toBe(false)
    expect(checkbox(wrapper, 'Fetch certificate revocation lists').element.checked).toBe(true)
  })

  it.each([
    ['store_intermediate_certs', 'Store intermediate certificates'],
    ['fetch_crls', 'Fetch certificate revocation lists'],
  ])('shows a message about %s on its checkbox and sums it up', async (field, label) => {
    // The check passes; only the save is refused.
    vi.mocked(postJson).mockImplementation(async (path) =>
      path === '/trust/settings/set'
        ? { result: 'failed', validations: { [`trust.${field}`]: 'Not like that.' } }
        : { result: 'ok' }
    )
    const wrapper = await mountView()
    await checkbox(wrapper, label).setValue(true)
    await save(wrapper)
    const found = checkbox(wrapper, label)
    expect(found.attributes('aria-invalid')).toBe('true')
    expect(descriptions(wrapper, found)).toContain('Not like that.')

    // The summary alert shows on a later tick than the field messages.
    await vi.waitFor(() => expect(wrapper.find('[role="alert"] a').exists()).toBe(true))
    const links = wrapper.findAll('[role="alert"] a')
    expect(links.map((link) => link.text())).toEqual([label])
    await links[0]?.trigger('click')
    expect(document.activeElement).toBe(found.element)
  })
})
