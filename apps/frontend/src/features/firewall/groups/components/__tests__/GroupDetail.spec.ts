import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { useGroupsStore } from '../../stores/groups'
import GroupDetail from '../GroupDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/firewall/groups'
const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({
      group: {
        ifname: 'lans',
        members: { lan: { value: 'LAN', selected: 1 }, opt1: { value: 'OPT1', selected: 0 } },
        sequence: '5',
        nogroup: '0',
        descr: 'Inside',
      },
    })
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
  mount(GroupDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return { apply: useGroupsStore().apply }
}

const field = (name: string) => document.querySelector<HTMLInputElement>(`#firewall-group-${name}`)
const labels = () =>
  [...document.querySelectorAll('.detail-drawer .field-label, .detail-drawer legend')].map((l) =>
    l.textContent?.replace('*', '').trim()
  )

describe('GroupDetail', () => {
  it("shows a group in upstream's fields", async () => {
    await openDrawer('g1')
    expect(labels()).toEqual(
      expect.arrayContaining([
        'Name(required)',
        'Members(required)',
        'Sequence(required)',
        'Description',
      ])
    )
    expect(document.body.textContent).toContain('(no) GUI groups')
    expect(field('ifname')!.value).toBe('lans')
    expect(field('sequence')!.value).toBe('5')
    expect(field('sequence')!.inputMode).toBe('numeric')
    expect(field('descr')!.value).toBe('Inside')
    expect(document.body.textContent).toContain('LAN')
  })

  it('saves the group and leaves it to apply', async () => {
    const { apply } = await openDrawer('g1')
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(calls()).toEqual([
      [
        '/firewall/group/set_item/{uuid}',
        { group: { ifname: 'lans', members: 'lan', sequence: '5', nogroup: '0', descr: 'Inside' } },
        { uuid: 'g1' },
      ],
    ])
    expect(apply.pending).toBe(true)
  })
})
