import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'
import itemFixture from '@/tests/fixtures/settings/auth-priv-get_item.json'
import searchFixture from '@/tests/fixtures/settings/auth-priv-search.json'
import {
  PrivilegeItemSchema,
  PrivilegeSearchSchema,
} from '@shared/zod/settings/users/privileges.dto'
import { usePrivilegesStore } from '../users/privileges'
import { usePrivilegeFilterStore } from '../users/privilegeFilter'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const LOCKOUT = 'User api can not lock itself out'
const ROOT = '1cbf8ae6-1a13-414c-a941-d36db8a147d1'
const ADMINS = 'c77ab0d2-99db-4d52-a53d-fb7f92243785'

const httpError = (status: number, data: unknown) =>
  new AxiosError('no', String(status), undefined, undefined, { status, data } as AxiosResponse)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(getJson).mockReset().mockResolvedValue(itemFixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.spyOn(bus, 'emit').mockClear()
})

describe('privilege schemas', () => {
  it('parse the captured answers', () => {
    expect(PrivilegeSearchSchema.parse(searchFixture).rows).toHaveLength(141)
    expect(Object.keys(PrivilegeItemSchema.parse(itemFixture).priv.users)).toEqual([ROOT])
  })

  it('accept an option list without options', () => {
    const { priv } = PrivilegeItemSchema.parse({ priv: { users: [], groups: [], id: 'x' } })
    expect(priv).toEqual({ users: {}, groups: {} })
  })
})

describe('privileges list', () => {
  it('loads the privileges', async () => {
    const { list } = usePrivilegesStore()
    await list.load()
    expect(postSearch).toHaveBeenCalledWith('/auth/priv/search')
    expect(list.rows[0]).toEqual({
      id: 'page-all',
      name: 'All pages',
      match: '*',
      authority: '',
      users: [],
      groups: ['admins'],
    })
  })

  it.each([
    ['unrestricted', 'unrestricted'],
    [[], ''],
    [undefined, ''],
  ])('reads the authority %j as "%s"', async (authority, expected) => {
    const row = { id: 'a', name: 'A', match: '', users: [], groups: [], authority }
    vi.mocked(postSearch).mockResolvedValue({ rows: [row] })
    const { list } = usePrivilegesStore()
    await list.load()
    expect(list.rows[0]?.authority).toBe(expected)
  })

  it('tells a list that has not loaded from an empty one', async () => {
    const store = usePrivilegesStore()
    vi.mocked(postSearch).mockRejectedValueOnce(httpError(403, {}))
    await store.list.load()
    expect(store.isLoaded).toBe(false)
    vi.mocked(postSearch).mockResolvedValueOnce({ rows: [] })
    await store.list.load()
    expect(store.isLoaded).toBe(true)
  })

  it('says why it could not be loaded', async () => {
    vi.mocked(postSearch).mockRejectedValue(httpError(403, {}))
    const { list } = usePrivilegesStore()
    await list.load()
    expect(rendered(list.error)).toBe(
      'Could not load the privileges. The API key lacks the privilege for this action.'
    )
    expect(list.loading).toBe(false)
  })
})

describe('privilege editor', () => {
  async function opened() {
    const store = usePrivilegesStore()
    await store.list.load()
    await store.editor.open('page-all')
    vi.mocked(postSearch).mockClear()
    return store
  }

  it('reads who holds the privilege', async () => {
    const { editor } = await opened()
    expect(getJson).toHaveBeenCalledWith('/auth/priv/get_item/{id}', { id: 'page-all' })
    expect(editor.detail).toEqual({
      id: 'page-all',
      form: { users: [], groups: [ADMINS] },
      users: [{ value: ROOT, label: 'root' }],
      groups: [{ value: ADMINS, label: 'admins' }],
    })
  })

  it('saves as comma lists, reloads the list and says that it applies', async () => {
    const { editor } = await opened()
    await expect(editor.save({ users: [ROOT, 'u2'], groups: [ADMINS] })).resolves.toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/auth/priv/set_item/{id}',
      { priv: { users: `${ROOT},u2`, groups: ADMINS } },
      { id: 'page-all' }
    )
    expect(postSearch).toHaveBeenCalledOnce()
    const [, notification] = vi.mocked(bus.emit).mock.calls[0]! as unknown as [
      string,
      { severity: string; message: Parameters<typeof rendered>[0] },
    ]
    expect(notification.severity).toBe('success')
    expect(rendered(notification.message)).toBe(
      'Privilege "All pages" saved. The change applies at once.'
    )
  })

  it('sends both lists when they are empty, which removes the last holder', async () => {
    const { editor } = await opened()
    await editor.save({ users: [], groups: [] })
    expect(vi.mocked(postJson).mock.calls[0]![1]).toEqual({ priv: { users: '', groups: '' } })
  })

  it.each([
    ['the lockout', httpError(500, { errorMessage: LOCKOUT, errorTitle: 'Usermanager' }), LOCKOUT],
    [
      'a missing privilege',
      httpError(403, {}),
      'Could not save the privilege. The API key lacks the privilege for this action.',
    ],
  ])('marks nothing as saved on %s', async (_, error, message) => {
    const store = await opened()
    vi.mocked(postJson).mockRejectedValue(error)
    await expect(store.editor.save({ users: [], groups: [] })).resolves.toBe(false)
    expect(rendered(store.editor.saveError)).toBe(message)
    expect(store.editor.saving).toBe(false)
    expect(postSearch).not.toHaveBeenCalled()
    expect(bus.emit).not.toHaveBeenCalled()
  })

  it('puts a validation message on its field', async () => {
    const { editor } = await opened()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'priv.users': 'Related item not found' },
    })
    await editor.save({ users: ['gone'], groups: [] })
    expect(editor.validations).toEqual({ users: 'Related item not found' })
    expect(editor.saveError).toBeNull()
  })

  it('shows a rejection that names no field', async () => {
    const { editor } = await opened()
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    await editor.save({ users: [], groups: [] })
    expect(rendered(editor.saveError)).toBe('The firewall did not save the privilege.')
  })
})

describe('privilege filter', () => {
  const names = (filter: ReturnType<typeof usePrivilegeFilterStore>) =>
    filter.filtered.map(({ id }) => id)

  beforeEach(async () => {
    const row = { match: '', users: [], groups: [] }
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        { ...row, id: 'page-all', name: 'All pages', match: '*', groups: ['admins'] },
        { ...row, id: 'page-dash', name: 'Dashboard', match: 'index.php*', users: ['bob'] },
        { ...row, id: 'page-diag', name: 'Diagnostics: Backup', match: 'ui/core/backup*' },
      ],
    })
    await usePrivilegesStore().list.load()
  })

  it.each([
    ['', ['page-all', 'page-dash', 'page-diag']],
    ['  ', ['page-all', 'page-dash', 'page-diag']],
    ['DASH', ['page-dash']],
    ['page-d', ['page-dash', 'page-diag']],
    ['ui/core', ['page-diag']],
    ['bob', ['page-dash']],
    ['admins', ['page-all']],
    ['backup diag', ['page-diag']],
    ['backup dash', []],
  ])('"%s" finds %j', (text, expected) => {
    const filter = usePrivilegeFilterStore()
    filter.text = text
    expect(names(filter)).toEqual(expected)
  })
})
