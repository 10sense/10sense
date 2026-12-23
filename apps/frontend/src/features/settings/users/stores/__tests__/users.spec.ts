import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { NewOtpSeedSchema, UserSearchSchema } from '@shared/zod/settings/users/users.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { readModel } from '@/lib/modelForm'
import { schemaFields, type ModelValuesOf } from '@/lib/modelSchema'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import userFixture from '@/tests/fixtures/settings/auth-user-get.json'
import searchFixture from '@/tests/fixtures/settings/auth-user-search.json'
import seedFixture from '@/tests/fixtures/settings/auth-user-new_otp_seed.handmade.json'
import { userModel } from '../../models'
import { useUsersStore } from '../users'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const uuid = '1cbf8ae6-1a13-414c-a941-d36db8a147d1'

const httpError = (status: number, data: unknown = {}) =>
  new AxiosError('failed', undefined, undefined, undefined, { status, data } as AxiosResponse)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

const emit = vi.spyOn(bus, 'emit')
/** The user as the firewall has it; a test changes what it needs. */
let user: Record<string, unknown>

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  user = { ...userFixture.user }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/auth/user/new_otp_seed' ? seedFixture : { user }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})
afterEach(() => vi.clearAllMocks())

/** Opens a user (a new one without `id`) and saves it with `changes`. */
async function save(
  changes: Partial<ModelValuesOf<typeof userModel>> = {},
  id: string | undefined = uuid
) {
  const store = useUsersStore()
  await store.editor.open(id)
  const saved = await store.editor.save({ ...store.editor.detail!.form, ...changes })
  return { store, saved }
}
/** The user in the last save request. */
const sent = () => (vi.mocked(postJson).mock.lastCall![1] as { user: object }).user

describe('schemas', () => {
  it('parse the captured answers', () => {
    expect(UserSearchSchema.safeParse(searchFixture).success).toBe(true)
    expect(() => readModel(userFixture.user, schemaFields(userModel))).not.toThrow()
    expect(NewOtpSeedSchema.safeParse(seedFixture).success).toBe(true)
  })

  // The search answer holds password hashes, OTP seeds and API keys of every user.
  it('drop the secrets in the list', () => {
    const { rows } = UserSearchSchema.parse(searchFixture)
    expect(JSON.stringify(rows)).not.toContain('REDACTED')
  })
})

describe('list', () => {
  it('loads the rows, without the secrets', async () => {
    const store = useUsersStore()
    await store.list.load()
    expect(postSearch).toHaveBeenCalledWith('/auth/user/search')
    expect(store.list.rows).toEqual([
      { id: uuid, name: 'root', fullName: 'System Administrator', groups: 'admins' },
    ])
  })

  it('shows the group ids when the firewall sends no names', async () => {
    const row = { uuid: 'u2', name: 'api', descr: '', group_memberships: '1999,2000' }
    vi.mocked(postSearch).mockResolvedValue({ rows: [row] })
    const store = useUsersStore()
    await store.list.load()
    expect(store.list.rows[0]).toEqual({ id: 'u2', name: 'api', fullName: '', groups: '1999,2000' })
  })

  it.each([
    [403, 'Could not load the users. The API key lacks the privilege for this action.'],
    [500, 'Could not load the users. Check the connection to the firewall.'],
  ])('says why it did not load (%i)', async (status, message) => {
    vi.mocked(postSearch).mockRejectedValue(httpError(status))
    const store = useUsersStore()
    await store.list.load()
    expect(store.list.error).toEqual(rendersAs(message))
    expect(store.list.loading).toBe(false)
  })

  it('ignores a slow answer after a newer one', async () => {
    const slow = deferred<unknown>()
    vi.mocked(postSearch).mockReturnValueOnce(slow.promise)
    const store = useUsersStore()
    const first = store.list.load()
    await store.list.load()
    slow.resolve({ rows: [] })
    await first
    expect(store.list.rows).toHaveLength(1)
  })
})

describe('editor', () => {
  it('converts the values of the firewall', async () => {
    const store = useUsersStore()
    await store.editor.open(uuid)
    expect(getJson).toHaveBeenCalledWith('/auth/user/get/{uuid}', { uuid })
    const detail = store.editor.detail!
    expect(detail.id).toBe(uuid)
    expect(detail.form).toMatchObject({
      scope: 'system',
      uid: '0',
      disabled: false,
      scrambled_password: false,
      shell: '/usr/local/bin/bash',
      language: '',
      group_memberships: ['1999'],
      priv: [],
    })
    expect(detail.options.group_memberships).toEqual([{ value: '1999', label: 'admins' }])
    expect(detail.options.language?.[0]).toEqual({ value: '', label: 'Default' })
  })

  it('converts them back, and sends no field that the drawer does not show', async () => {
    const { saved } = await save({
      disabled: true,
      group_memberships: ['1999', '2000'],
      priv: ['page-all', 'page-diagnostics-ping'],
      otp_seed: 'SEED',
    })
    expect(saved).toBe(true)
    expect(vi.mocked(postJson).mock.calls[0]).toEqual([
      '/auth/user/set/{uuid}',
      expect.anything(),
      { uuid },
    ])
    // Neither the password, nor what would change the API keys or the dashboard.
    expect(sent()).toEqual({
      disabled: '1',
      name: 'root',
      scrambled_password: '0',
      descr: 'System Administrator',
      email: '',
      comment: '',
      landing_page: '',
      language: '',
      shell: '/usr/local/bin/bash',
      expires: '',
      group_memberships: '1999,2000',
      priv: 'page-all,page-diagnostics-ping',
      otp_seed: 'SEED',
      authorizedkeys: 'REDACTED',
    })
  })

  it('never shows a password that the firewall sends', async () => {
    user.password = '$argon2id$hash'
    const store = useUsersStore()
    await store.editor.open(uuid)
    expect(store.editor.detail!.form.password).toBe('')
    expect(JSON.stringify(store.$state)).not.toContain('argon2id')
  })

  it('has the firewall check a user without saving it, and leaves an empty password out', async () => {
    const store = useUsersStore()
    await store.editor.open(uuid)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'user.name': 'The name of a system user can not be changed.' },
    })
    const form = store.editor.detail!.form
    expect(await store.editor.verify!({ ...form, name: 'root2' })).toEqual({
      name: 'The name of a system user can not be changed.',
    })
    const [path, body, params] = vi.mocked(postJson).mock.lastCall!
    expect(path).toBe('/tensense/model/validate/{module}/{controller}/{path}/{uuid}')
    expect(params).toEqual({ module: 'auth', controller: 'user', path: 'user', uuid })
    expect(body).toMatchObject({ user: { name: 'root2' } })
    expect((body as { user: object }).user).not.toHaveProperty('password')
    expect(store.editor.detail!.form.name).toBe('root')
  })

  it('has a typed password checked', async () => {
    const store = useUsersStore()
    await store.editor.open()
    vi.mocked(postJson).mockResolvedValue({ result: 'ok' })
    await store.editor.verify!({ ...store.editor.detail!.form, name: 'alice', password: 'secret' })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { user: expect.objectContaining({ name: 'alice', password: 'secret' }) },
      { module: 'auth', controller: 'user', path: 'user' }
    )
  })

  it('sends a password that was typed', async () => {
    await save({ password: 'new secret', scrambled_password: true })
    expect(sent()).toMatchObject({ password: 'new secret', scrambled_password: '1' })
  })

  it('empties the memberships and privileges', async () => {
    await save({ group_memberships: [], priv: [] })
    expect(sent()).toMatchObject({ group_memberships: '', priv: '' })
  })

  it('creates a user, reloads the list and says so', async () => {
    const store = useUsersStore()
    await store.editor.open()
    expect(getJson).toHaveBeenCalledWith('/auth/user/get')
    await store.editor.save({ ...store.editor.detail!.form, name: 'alice', password: 'secret' })
    expect(postJson).toHaveBeenCalledWith('/auth/user/add', expect.anything())
    expect(sent()).toMatchObject({ name: 'alice', password: 'secret' })
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('User "alice" created.'),
    })
  })

  it('puts each rejection on its field, and the others in the general error', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: {
        'user.name': 'This username already exist.',
        'user.password': 'A password is required',
        'user.sequence': 'Invalid sequence.',
      },
    })
    const { store, saved } = await save()
    expect(saved).toBe(false)
    expect(store.editor.validations).toEqual({
      name: 'This username already exist.',
      password: 'A password is required',
    })
    expect(store.editor.saveError).toEqual(
      rendersAs('The firewall did not save the user. sequence: Invalid sequence.')
    )
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('shows the general error when no field was rejected', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    const { store } = await save()
    expect(store.editor.saveError).toEqual(rendersAs('The firewall did not save the user.'))
  })

  it('shows verbatim why the firewall refuses a save', async () => {
    const errorMessage = 'User api can not lock itself out'
    vi.mocked(postJson).mockRejectedValue(httpError(500, { errorMessage }))
    const { store } = await save()
    expect(store.editor.saveError).toEqual(rendersAs(errorMessage))
    expect(store.editor.saving).toBe(false)
  })

  it('says why it did not load', async () => {
    vi.mocked(getJson).mockRejectedValue(httpError(403))
    const store = useUsersStore()
    await store.editor.open(uuid)
    expect(store.editor.loading).toBe(false)
    expect(store.editor.loadError).toEqual(
      rendersAs('Could not load the user. The API key lacks the privilege for this action.')
    )
  })

  it('forgets the record, and the OTP seed in it, once closed', async () => {
    user.otp_seed = 'STOREDSEED'
    const store = useUsersStore()
    await store.editor.open(uuid)
    expect(JSON.stringify(store.$state)).toContain('STOREDSEED')
    store.editor.close()
    expect(JSON.stringify(store.$state)).not.toContain('STOREDSEED')
  })
})

describe('newSeed', () => {
  it('hands a new seed over without keeping it', async () => {
    const store = useUsersStore()
    const use = vi.fn()
    expect(await store.newSeed.run(use)).toBe(true)
    expect(getJson).toHaveBeenCalledWith('/auth/user/new_otp_seed')
    expect(use).toHaveBeenCalledExactlyOnceWith(seedFixture.seed, seedFixture.otp_uri_template)
    expect(JSON.stringify(store.$state)).not.toContain(seedFixture.seed)
  })

  it('says why there is none', async () => {
    vi.mocked(getJson).mockRejectedValue(httpError(403))
    const store = useUsersStore()
    store.newSeed.attach()
    const use = vi.fn()
    expect(await store.newSeed.run(use)).toBe(false)
    expect(use).not.toHaveBeenCalled()
    expect(store.newSeed.error).toEqual(
      rendersAs(
        'Could not generate a new OTP seed. The API key lacks the privilege for this action.'
      )
    )
  })
})

describe('removal', () => {
  it('removes the user and reloads the list', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const store = useUsersStore()
    expect(await store.removal.run(uuid, 'alice')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/auth/user/del/{uuids}', {}, { uuids: uuid })
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('User "alice" removed.'),
    })
  })

  it('shows verbatim why the firewall refuses', async () => {
    const errorMessage = 'Not allowed to remove logged in user api'
    vi.mocked(postJson).mockRejectedValue(httpError(500, { errorMessage }))
    const store = useUsersStore()
    store.removal.attach()
    expect(await store.removal.run(uuid, 'api')).toBe(false)
    expect(store.removal.error).toEqual(rendersAs(errorMessage))
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('is not done when the firewall has no such user', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const store = useUsersStore()
    store.removal.attach()
    expect(await store.removal.run(uuid, 'alice')).toBe(false)
    expect(store.removal.error).toEqual(rendersAs('Could not remove user "alice".'))
  })
})
