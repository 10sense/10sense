import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendered, rendersAs } from '@/tests/messages'
import itemFixture from '@/tests/fixtures/settings/auth-group-get.json'
import searchFixture from '@/tests/fixtures/settings/auth-group-search.json'
import { useGroupsStore } from '../groups'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const emit = vi.spyOn(bus, 'emit')
const adminsId = searchFixture.rows[0]!.uuid

const httpError = (status: number, data: unknown = {}) =>
  new AxiosError('failed', undefined, undefined, undefined, { status, data } as AxiosResponse)

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  vi.mocked(getJson).mockReset().mockResolvedValue(itemFixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

describe('groups list', () => {
  it('loads the groups with their number of members', async () => {
    const { list } = useGroupsStore()
    await list.load()
    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/auth/group/search')
    expect(list.rows).toEqual([
      // The only member, root, has the user id 0.
      { id: adminsId, name: 'admins', members: 1, description: 'System Administrators' },
    ])
  })

  it.each([
    ['', 0],
    ['2000,2001,2002', 3],
  ])('counts the members "%s"', async (member, count) => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...searchFixture.rows[0], member }] })
    const { list } = useGroupsStore()
    await list.load()
    expect(list.rows[0]!.members).toBe(count)
  })

  it.each([
    [403, 'The API key lacks the privilege for this action.'],
    [500, 'Check the connection to the firewall.'],
  ])('reports a load that fails with %s', async (status, cause) => {
    vi.mocked(postSearch).mockRejectedValue(httpError(status))
    const { list } = useGroupsStore()
    await list.load()
    expect(rendered(list.error)).toBe(`Could not load the groups. ${cause}`)
    expect(list.loading).toBe(false)
  })

  it('is not overwritten by a slower, older load', async () => {
    let answerFirst!: (value: unknown) => void
    vi.mocked(postSearch).mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
    const { list } = useGroupsStore()
    const first = list.load()
    await list.load()
    answerFirst({ rows: [] })
    await first
    expect(list.rows).toHaveLength(1)
  })
})

describe('groups editor', () => {
  it('reads a group', async () => {
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/auth/group/get/{uuid}', { uuid: adminsId })
    expect(editor.detail).toMatchObject({
      id: adminsId,
      form: {
        scope: 'system',
        gid: '1999',
        name: 'admins',
        description: 'System Administrators',
        priv: ['page-all'],
        member: ['0'],
        source_networks: [],
      },
    })
    expect(editor.detail?.options.member).toEqual([{ value: '0', label: 'root' }])
    expect(editor.detail?.options.priv).toHaveLength(141)
    expect(editor.detail?.options.priv?.[0]).toEqual({ value: 'page-all', label: 'All pages' })
  })

  it('reads several source networks as a list', async () => {
    const source_networks = {
      '10.0.0.0/8': { value: '10.0.0.0/8', selected: 1 },
      'fd00::/8': { value: 'fd00::/8', selected: 1 },
    }
    vi.mocked(getJson).mockResolvedValue({ group: { ...itemFixture.group, source_networks } })
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    expect(editor.detail?.form.source_networks).toEqual(['10.0.0.0/8', 'fd00::/8'])
  })

  it('saves only the fields of the drawer, reloads the list and says so', async () => {
    const { editor, list } = useGroupsStore()
    await editor.open(adminsId)
    const saved = await editor.save({
      name: 'ops',
      description: 'Operators',
      priv: ['page-all', 'page-diagnostics-arptable'],
      member: ['0', '2000'],
      source_networks: ['10.0.0.0/8', 'fd00::/8'],
    })
    expect(saved).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/auth/group/set/{uuid}',
      {
        group: {
          name: 'ops',
          description: 'Operators',
          priv: 'page-all,page-diagnostics-arptable',
          member: '0,2000',
          source_networks: '10.0.0.0/8,fd00::/8',
        },
      },
      { uuid: adminsId }
    )
    expect(list.rows).toHaveLength(1)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Group "ops" saved.'),
    })
  })

  it('has the firewall check a group without saving it', async () => {
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: {
        'group.name': 'A groupname must contain a maximum of 32 alphanumeric characters.',
      },
    })
    expect(await editor.verify!({ ...editor.detail!.form, name: 'bad name!' })).toEqual({
      name: 'A groupname must contain a maximum of 32 alphanumeric characters.',
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { group: expect.objectContaining({ name: 'bad name!', member: '0' }) },
      { module: 'auth', controller: 'group', path: 'group', uuid: adminsId }
    )
  })

  // Upstream skips a field that is missing from the request.
  it('sends empty strings to remove the last member, privilege and network', async () => {
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    await editor.save({ name: 'a', description: '', priv: [], member: [], source_networks: [] })
    expect(vi.mocked(postJson).mock.calls[0]![1]).toEqual({
      group: { name: 'a', description: '', priv: '', member: '', source_networks: '' },
    })
  })

  it('creates a group', async () => {
    const { editor } = useGroupsStore()
    await editor.open()
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/auth/group/get')
    await editor.save({ ...editor.detail!.form, name: 'new' })
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/auth/group/add', {
      group: {
        name: 'new',
        description: 'System Administrators',
        priv: 'page-all',
        member: '0',
        source_networks: '',
      },
    })
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Group "new" created.'),
    })
  })

  it('puts a rejected field next to the field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'group.name': 'This groupname already exist.' },
    })
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    expect(await editor.save(editor.detail!.form)).toBe(false)
    expect(editor.validations).toEqual({ name: 'This groupname already exist.' })
    expect(editor.saveError).toBeNull()
    expect(postSearch).not.toHaveBeenCalled()
  })

  it.each([
    [{ result: 'failed' }, 'The firewall did not save the group.'],
    [
      { result: 'failed', validations: { 'group.sequence': 'Invalid sequence.' } },
      'The firewall did not save the group. sequence: Invalid sequence.',
    ],
  ])('reports a rejection that no field shows', async (answer, message) => {
    vi.mocked(postJson).mockResolvedValue(answer)
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    await editor.save(editor.detail!.form)
    expect(rendered(editor.saveError)).toBe(message)
  })

  it('shows the refusal of a self-lockout as it is', async () => {
    vi.mocked(postJson).mockRejectedValue(
      httpError(500, { errorMessage: 'User api can not lock itself out' })
    )
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    expect(await editor.save(editor.detail!.form)).toBe(false)
    expect(rendered(editor.saveError)).toBe('User api can not lock itself out')
    expect(editor.saving).toBe(false)
  })

  it('reports a group that cannot be loaded', async () => {
    vi.mocked(getJson).mockRejectedValue(httpError(403))
    const { editor } = useGroupsStore()
    await editor.open(adminsId)
    expect(rendered(editor.loadError)).toBe(
      'Could not load the group. The API key lacks the privilege for this action.'
    )
    expect(editor.loading).toBe(false)
  })
})

describe('groups removal', () => {
  it('removes the group, reloads the list and says so', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { removal } = useGroupsStore()
    expect(await removal.run('u1', 'ops')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/auth/group/del/{uuids}', {}, { uuids: 'u1' })
    expect(postSearch).toHaveBeenCalledOnce()
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Group "ops" removed.'),
    })
  })

  it('reports a group that was not removed', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const { removal } = useGroupsStore()
    removal.attach()
    expect(await removal.run('u1', 'ops')).toBe(false)
    expect(rendered(removal.error)).toBe('Could not remove group "ops".')
    expect(postSearch).not.toHaveBeenCalled()
  })

  it("shows the firewall's refusal as it is", async () => {
    vi.mocked(postJson).mockRejectedValue(
      httpError(500, { errorMessage: 'Not allowed to delete system group admins' })
    )
    const { removal } = useGroupsStore()
    removal.attach()
    await removal.run('u1', 'admins')
    expect(rendered(removal.error)).toBe('Not allowed to delete system group admins')
  })
})
