import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { typeInto, verified } from '@/tests/saveButton'
import { useOneToOneStore } from '../../stores/oneToOne'
import OneToOneEditor from '../OneToOneEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/firewall/nat/one-to-one'
const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
const option = (selected: string, values: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(values).map(([value, label]) => [
      value,
      { value: label, selected: value === selected ? 1 : 0 },
    ])
  )

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      String(path).endsWith('list_network_select_options')
        ? { networks: { label: 'Networks', items: { any: 'any', lan: 'LAN net' } } }
        : {
            rule: {
              enabled: '1',
              sequence: '10',
              categories: option('', { c1: 'Servers' }),
              description: 'Web',
              interface: option('wan', { wan: 'WAN', lan: 'LAN' }),
              type: option('binat', { binat: 'BINAT', nat: 'NAT' }),
              external: '203.0.113.10',
              source_not: '0',
              source_net: '10.0.0.10',
              destination_not: '0',
              destination_net: 'any',
              log: '0',
              natreflection: option('', { '': 'Default', enable: 'Enable', disable: 'Disable' }),
              audit: {
                created: {
                  username: 'root@10.0.0.1',
                  time: '2026-12-01 10:00:00',
                  description: 'API',
                },
                updated: { username: '', time: '', description: '' },
                userdata: { note: 'For the web server' },
              },
            },
          }
    )
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: [] })
})

async function openDrawer(id: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${list}/edit/${id}`)
  mount(OneToOneEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { apply: useOneToOneStore().apply }
}

const field = (name: string) =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#firewall-one-to-one-${name}`)
const labels = () =>
  [...document.querySelectorAll('.route-drawer .field-label, .route-drawer legend')].map((l) =>
    l.textContent?.replace('*', '').replace('(required)', '').trim()
  )

/** The answers as before, but for `action`, which fails. */
function failing(action: string) {
  const answer = vi.mocked(getJson).getMockImplementation()!
  vi.mocked(getJson).mockImplementation(async (...args) => {
    if (String(args[0]).endsWith(action)) throw httpError(500)
    return answer(...args)
  })
  return () => vi.mocked(getJson).mockImplementation(answer)
}

describe('OneToOneEditor', () => {
  it("shows a rule in upstream's fields, with its audit", async () => {
    await openDrawer('r1')
    expect(labels()).toEqual(
      expect.arrayContaining([
        'Description',
        'Interface',
        'Type',
        'External network',
        'Source',
        'Destination',
        'NAT reflection',
      ])
    )
    expect(field('external')!.value).toBe('203.0.113.10')
    expect(field('source_net')!.value).toBe('10.0.0.10')
    const text = document.body.textContent
    expect(text).toContain('root@10.0.0.1')
    expect(text).toContain('2026-12-01 10:00:00')
    expect(text).not.toContain('Updated')
    expect(document.querySelector('textarea')!.value).toBe('For the web server')
  })

  it('saves the rule with its note and leaves it to apply', async () => {
    const { apply } = await openDrawer('r1')
    await typeInto(field('description'), 'Website')
    await verified()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/one_to_one/set_rule/{uuid}',
        {
          rule: expect.objectContaining({
            enabled: '1',
            description: 'Website',
            interface: 'wan',
            type: 'binat',
            external: '203.0.113.10',
            source_net: '10.0.0.10',
            destination_net: 'any',
            natreflection: '',
            audit: expect.objectContaining({ userdata: { note: 'For the web server' } }),
          }),
        },
        { uuid: 'r1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })

  it('says why in place of the form when the networks did not load', async () => {
    failing('list_network_select_options')
    await openDrawer('r1')
    expect(shownErrors()).toEqual([
      expect.stringContaining('Could not load the networks to choose from.'),
    ])
    expect(document.querySelector('form')).toBeNull()
  })
})
