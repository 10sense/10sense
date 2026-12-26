import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import SelectField from '@/features/app/components/form/SelectField.vue'
import { typeInto, verified } from '@/tests/saveButton'
import { useAliasesStore } from '../../stores/aliases'
import AliasEditor from '../AliasEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const options = (values: string[], selected = '') =>
  Object.fromEntries(
    values.map((v) => [v, { value: v || 'None', selected: v === selected ? 1 : 0 }])
  )

const alias = {
  enabled: '1',
  name: 'web',
  type: options(['host', 'network', 'urljson', 'geoip', 'external'], 'host'),
  proto: options(['IPv4', 'IPv6']),
  categories: [],
  updatefreq: '',
  content: { '10.0.0.1': { value: '10.0.0.1', selected: 1 } },
  path_expression: '',
  authtype: options(['', 'Basic', 'Bearer', 'Header'], ''),
  username: '',
  password: '',
  interface: options(['', 'lan']),
  counters: '0',
  expire: '',
  description: 'Web servers',
}

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      switch (path) {
        case '/firewall/alias/list_countries':
          return {
            NL: { name: 'Netherlands', region: 'Europe' },
            BE: { name: 'Belgium', region: 'Europe' },
            JP: { name: 'Japan', region: 'Asia' },
          }
        case '/firewall/alias/list_user_groups':
        case '/firewall/alias/list_network_aliases':
          return []
        default:
          return { alias }
      }
    })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

let wrapper: VueWrapper

async function openDrawer(id: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`/firewall/aliases/list/edit/${id}`)
  wrapper = mount(AliasEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { apply: useAliasesStore().apply }
}

async function choose(id: string, value: string) {
  const select = wrapper.findAllComponents(SelectField).find((c) => c.props('id') === id)!
  select.vm.$emit('update:modelValue', value)
  await flushPromises()
}

const labels = () =>
  [...document.querySelectorAll('.route-drawer .field-label, .route-drawer legend')].map((l) =>
    l.textContent?.replace(/\*|\(required\)/g, '').trim()
  )
const field = (name: string) => document.querySelector(`#firewall-alias-${name}`)

describe('AliasEditor', () => {
  it('asks what a host alias needs, as upstream: hostnames are looked up again', async () => {
    await openDrawer('a1')
    expect(labels()).toEqual([
      'Name',
      'Type',
      'Categories',
      'Refresh frequency',
      'Content',
      'Description',
    ])
    expect(field('enabled')).not.toBeNull()
    expect(field('counters')).not.toBeNull()
  })

  it("asks for a URL table's path, refresh and authorization, named after the authorization", async () => {
    await openDrawer('a1')
    await choose('firewall-alias-type', 'urljson')
    expect(labels()).toEqual(
      expect.arrayContaining(['Refresh frequency', 'Path expression', 'Authorization'])
    )
    expect(labels()).not.toContain('Username')

    await choose('firewall-alias-authtype', 'Header')
    expect(labels()).toEqual(expect.arrayContaining(['HTTP header', 'API token']))
    await choose('firewall-alias-authtype', 'Basic')
    expect(labels()).toEqual(expect.arrayContaining(['Username', 'Password']))
  })

  it('offers the types of the firewall: no plain URL where it is gone', async () => {
    await openDrawer('a1')
    const type = wrapper
      .findAllComponents(SelectField)
      .find((c) => c.props('id') === 'firewall-alias-type')!
    const values = (type.props('options') as { value: string }[]).map(({ value }) => value)
    expect(values).toEqual(['host', 'network', 'urljson', 'geoip', 'external'])
  })

  it('asks for no content of an external alias, but its expiry', async () => {
    await openDrawer('a1')
    await choose('firewall-alias-type', 'external')
    expect(labels()).toContain('Expire')
    expect(labels()).not.toContain('Content')
    expect(field('counters')).not.toBeNull()
  })

  it("chooses a GeoIP alias's countries by region", async () => {
    await openDrawer('a1')
    await choose('firewall-alias-type', 'geoip')
    expect(labels()).toEqual(expect.arrayContaining(['Protocol', 'Content']))
    const regions = [...document.querySelectorAll('#firewall-alias-content label')].map(
      (l) => l.textContent
    )
    expect(regions).toEqual(['Asia', 'Europe'])
    const all = [...document.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === 'Select all countries of Europe'
    )!
    all.click()
    await flushPromises()
    expect(document.body.textContent).toContain('2 of 2 selected')
  })

  it('saves the content one entry per line, and leaves it to apply', async () => {
    const { apply } = await openDrawer('a1')
    await typeInto(field('description'), 'Web farm')
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/alias/set_item/{uuid}',
        {
          alias: expect.objectContaining({
            name: 'web',
            type: 'host',
            content: '10.0.0.1',
            description: 'Web farm',
          }),
        },
        { uuid: 'a1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })

  it('saves although a field its type no longer has holds an invalid value', async () => {
    await openDrawer('a1')
    await wrapper.find('#firewall-alias-updatefreq').setValue('abc')
    await choose('firewall-alias-type', 'network')
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/alias/set_item/{uuid}',
        { alias: expect.objectContaining({ type: 'network', updatefreq: '' }) },
        { uuid: 'a1' },
      ],
    ])
    expect(field('updatefreq')).toBeNull()
  })
})
