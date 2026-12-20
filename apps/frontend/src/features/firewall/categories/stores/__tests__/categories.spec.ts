import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendered } from '@/tests/messages'
import { recordToasts } from '@/tests/toasts'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)
const download = vi.hoisted(() => ({ downloadFile: vi.fn(), downloadFailure: vi.fn() }))
vi.mock('@/lib/download', () => download)

import { useCategoriesStore } from '../categories'

/** The success toasts of the test, as the user reads them. */
function successes() {
  const { toasts } = recordToasts()
  return () =>
    toasts.filter(({ severity }) => severity === 'success').map(({ message }) => rendered(message))
}

describe('categories store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({
      rows: [
        { uuid: 'c1', name: 'web', auto: '0', color: 'ff0000' },
        { uuid: 'c2', name: 'vpn', auto: '1', color: '' },
      ],
    })
  })

  it('lists the categories, by name, with their colour', async () => {
    const { list } = useCategoriesStore()
    await list.load()
    expect(api.postSearch).toHaveBeenCalledWith('/firewall/category/search_item')
    expect(list.rows).toEqual([
      { id: 'c1', name: 'web', auto: false, color: 'ff0000' },
      { id: 'c2', name: 'vpn', auto: true, color: '' },
    ])
  })

  it('checks a category against its model; a change is live once saved', async () => {
    api.getJson.mockResolvedValue({ category: { color: '', name: '', auto: '0' } })
    const { editor, removal } = useCategoriesStore()
    await editor.open()
    expect(api.getJson).toHaveBeenCalledWith('/firewall/category/get_item')
    api.postJson.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'category.color': 'A valid color code consists of 6 hex digits.' },
    })
    const form = { ...editor.detail!.form, name: 'web', color: 'red' }
    expect(await editor.verify!(form)).toEqual({
      color: 'A valid color code consists of 6 hex digits.',
    })
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { category: { name: 'web', color: 'red', auto: '0' } },
      { module: 'firewall', controller: 'category', path: 'categories.category' }
    )

    const notices = successes()
    api.postJson.mockResolvedValueOnce({ result: 'deleted' })
    await removal.run('c1', 'web')
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/firewall/category/del_item/{uuid}',
      {},
      { uuid: 'c1' }
    )
    expect(notices()).toContain('Removed web.')
  })

  it('exports the categories as CSV', async () => {
    const { exportCsv } = useCategoriesStore()
    await exportCsv.run()
    expect(download.downloadFile).toHaveBeenCalledWith('/firewall/category/download', undefined, {
      fallbackName: 'categories.csv',
    })
  })

  it('imports CSV: saves the rows accepted and names the others', async () => {
    const { list, importCsv } = useCategoriesStore()
    api.postJson.mockResolvedValueOnce({
      inserted: 1,
      updated: 0,
      validations: [{ sequence: 1, message: 'A category with this name already exists.' }],
    })
    importCsv.attach()
    expect(await importCsv.run('name;color\nweb;ff0000\nweb;00ff00')).toBe(false)
    expect(api.postJson).toHaveBeenCalledWith('/firewall/category/upload', {
      payload: 'name;color\nweb;ff0000\nweb;00ff00',
    })
    expect(list.rows).toHaveLength(2)
    expect(importCsv.error?.map(rendered)).toEqual([
      'Could not import the categories.',
      'Row 2: A category with this name already exists.',
    ])
  })

  it('says how many categories an import added and updated', async () => {
    const notices = successes()
    const { importCsv } = useCategoriesStore()
    api.postJson.mockResolvedValueOnce({ inserted: 2, updated: 1, validations: [] })
    expect(await importCsv.run('name\na\nb\nc')).toBe(true)
    expect(notices()).toContain('Added 2 categories and updated 1.')
  })
})
