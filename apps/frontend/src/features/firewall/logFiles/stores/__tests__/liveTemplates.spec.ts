import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { useLiveTemplatesStore } from '../liveTemplates'

vi.mock('@/lib/api', () => ({ postJson: vi.fn(), postSearch: vi.fn() }))

const rows = [
  { uuid: 't1', name: 'Blocked', filters: 'action=block,src~10.0.0', or: '0' },
  { uuid: 't2', name: 'Old', filters: 'interface_name=vtnet0,src or dst~10', or: '1' },
]

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows })
})

describe('useLiveTemplatesStore', () => {
  it('lists the templates with their filters, counting those it cannot read', async () => {
    const store = useLiveTemplatesStore()
    await store.list.load()
    expect(postSearch).toHaveBeenCalledWith('/diagnostics/lvtemplate/search_item')
    expect(store.list.rows).toEqual([
      {
        id: 't1',
        name: 'Blocked',
        any: false,
        unread: [],
        filters: [
          { field: 'action', operator: '=', value: 'block' },
          { field: 'src', operator: '~', value: '10.0.0' },
        ],
      },
      {
        id: 't2',
        name: 'Old',
        any: true,
        unread: ['src or dst~10'],
        filters: [{ field: 'interface', operator: '=', value: 'vtnet0' }],
      },
    ])
  })

  it('adds a template, keeps its id and lists it', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'saved', uuid: 't3' })
    const store = useLiveTemplatesStore()
    expect(await store.add.run('New', { filters: 'action=pass', or: '1' })).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/diagnostics/lvtemplate/add_item', {
      template: { name: 'New', filters: 'action=pass', or: '1' },
    })
    expect(store.added).toBe('t3')
    expect(postSearch).toHaveBeenCalled()
  })

  it('says why the firewall did not save it', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'template.name': 'Should be a string between 1 and 255 characters.' },
    })
    const store = useLiveTemplatesStore()
    const detach = store.add.attach()
    expect(await store.add.run('x', { filters: 'action=pass', or: '0' })).toBe(false)
    expect(store.add.error).toHaveLength(2)
    expect(postSearch).not.toHaveBeenCalled()
    detach()
  })

  it('updates a template under its name, and removes one', async () => {
    const store = useLiveTemplatesStore()
    await store.list.load()
    const [template] = store.list.rows
    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await store.update.run(template!, { filters: 'action=pass', or: '0' })
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/lvtemplate/set_item/{uuid}',
      { template: { name: 'Blocked', filters: 'action=pass', or: '0' } },
      { uuid: 't1' }
    )
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    expect(await store.removal.run(template!)).toBe(true)
    expect(postJson).toHaveBeenLastCalledWith(
      '/diagnostics/lvtemplate/del_item/{uuid}',
      {},
      { uuid: 't1' }
    )
  })
})
