import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { ApiKeyCreatedSchema, ApiKeySearchSchema } from '@shared/zod/settings/users/apiKeys.dto'
import { postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { rendersAs } from '@/tests/messages'
import createdFixture from '@/tests/fixtures/settings/auth-user-add_api_key.handmade.json'
import searchFixture from '@/tests/fixtures/settings/auth-user-search_api_key.json'
import { useApiKeysStore } from '../users/apiKeys'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const forbidden = new AxiosError('failed', undefined, undefined, undefined, {
  status: 403,
  data: {},
} as AxiosResponse)

const abandoned =
  'An API key was created for user "alice", but its secret was not shown. You can remove the key on the API tab of that user.'

const emit = vi.spyOn(bus, 'emit')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})
afterEach(() => vi.clearAllMocks())

describe('schemas', () => {
  it('parse the answers', () => {
    expect(ApiKeySearchSchema.safeParse(searchFixture).success).toBe(true)
    expect(ApiKeyCreatedSchema.safeParse(createdFixture).success).toBe(true)
    expect(ApiKeyCreatedSchema.safeParse({ result: 'failed' }).success).toBe(true)
  })
})

describe('list', () => {
  it('loads the keys', async () => {
    const store = useApiKeysStore()
    await store.list.load()
    expect(postSearch).toHaveBeenCalledWith('/auth/user/search_api_key')
    expect(store.list.rows).toEqual([
      { id: 'UkVEQUNURUQtS0VZLTE=', username: 'root', key: 'REDACTED-KEY-1' },
      { id: 'UkVEQUNURUQtS0VZLTI=', username: 'root', key: 'REDACTED-KEY-2' },
    ])
  })

  it('keeps nothing else of the answer', async () => {
    const row = { ...searchFixture.rows[0], secret: '$6$HASH', descr: 'backup' }
    vi.mocked(postSearch).mockResolvedValue({ rows: [row] })
    const store = useApiKeysStore()
    await store.list.load()
    expect(Object.keys(store.list.rows[0]!)).toEqual(['id', 'username', 'key'])
  })

  it.each([
    ['offline', new Error('offline'), 'errors.cause.unreachable'],
    ['403', forbidden, 'errors.cause.forbidden'],
  ])('says why it did not load: %s', async (_, error, reason) => {
    vi.mocked(postSearch).mockRejectedValue(error)
    const store = useApiKeysStore()
    await store.list.load()
    expect(store.list.loading).toBe(false)
    expect(store.list.error).toEqual([
      rendersAs('Could not load the API keys.'),
      expect.objectContaining({ key: reason }),
    ])
  })

  it('ignores a slow answer after a newer one', async () => {
    let answerFirst!: (value: unknown) => void
    vi.mocked(postSearch).mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
    const store = useApiKeysStore()
    const first = store.list.load()
    await store.list.load()
    answerFirst({ rows: [] })
    await first
    expect(store.list.rows).toHaveLength(2)
  })
})

describe('creation', () => {
  it('hands the new key over, and keeps the secret nowhere', async () => {
    vi.mocked(postJson).mockResolvedValue(createdFixture)
    const store = useApiKeysStore()
    const use = vi.fn(() => true)
    expect(await store.creation.run('alice', use)).toBe(true)
    expect(postJson).toHaveBeenCalledWith(
      '/auth/user/add_api_key/{username}',
      {},
      { username: 'alice' }
    )
    const { hostname, key, secret } = createdFixture
    expect(use).toHaveBeenCalledExactlyOnceWith({ hostname, key, secret })
    expect(JSON.stringify(store.$state)).not.toContain(secret)
    expect(JSON.stringify(emit.mock.calls)).not.toContain(secret)
    expect(postSearch).toHaveBeenCalledOnce()
  })

  it.each([
    ['refused', { result: 'failed' }],
    ['without a secret', { ...createdFixture, secret: '' }],
  ])('fails when the answer is %s', async (_, answer) => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    vi.mocked(postJson).mockResolvedValue(answer)
    const store = useApiKeysStore()
    store.creation.attach()
    const use = vi.fn(() => true)
    expect(await store.creation.run('alice', use)).toBe(false)
    expect(use).not.toHaveBeenCalled()
    expect(store.creation.error![0]).toEqual(rendersAs('Could not create an API key.'))
    expect(store.creation.busy).toBe(false)
  })

  it.each([
    ['times out', () => Promise.reject(new AxiosError('timeout', 'ECONNABORTED'))],
    ['is not understood', () => Promise.resolve({ result: 'ok' })],
  ])('reloads when the answer %s, as there may be a key', async (_, answer) => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    vi.mocked(postJson).mockImplementation(answer)
    const store = useApiKeysStore()
    store.creation.attach()
    expect(await store.creation.run('alice', () => true)).toBe(false)
    expect(postSearch).toHaveBeenCalledOnce()
  })

  it('says so, without the key, when nobody saw the secret', async () => {
    vi.mocked(postJson).mockResolvedValue(createdFixture)
    const store = useApiKeysStore()
    await store.creation.run('alice', () => false)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'warning',
      message: rendersAs(abandoned),
    })
    const said = JSON.stringify(emit.mock.calls)
    expect(said).not.toContain(createdFixture.secret)
    expect(said).not.toContain(createdFixture.key)
  })

  it('says nothing when the secret was shown', async () => {
    vi.mocked(postJson).mockResolvedValue(createdFixture)
    await useApiKeysStore().creation.run('alice', () => true)
    expect(emit).not.toHaveBeenCalled()
  })

  it('never logs the secret of an answer it does not understand', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(postJson).mockResolvedValue({ ...createdFixture, key: 1 })
    const store = useApiKeysStore()
    store.creation.attach()
    await store.creation.run('alice', () => true)
    expect(log).toHaveBeenCalled()
    expect(JSON.stringify(log.mock.calls)).not.toContain(createdFixture.secret)
    log.mockRestore()
  })
})

describe('removal', () => {
  it('removes the key by its id and reloads', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const store = useApiKeysStore()
    expect(await store.removal.run('abc')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/auth/user/del_api_key/{id}', {}, { id: 'abc' })
    expect(postSearch).toHaveBeenCalledOnce()
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('API key removed.'),
    })
  })

  it.each(['not found', 'failed'])('fails and reloads when the answer is "%s"', async (result) => {
    vi.mocked(postJson).mockResolvedValue({ result })
    const store = useApiKeysStore()
    store.removal.attach()
    expect(await store.removal.run('abc')).toBe(false)
    expect(store.removal.error).toEqual([rendersAs('Could not remove the API key.')])
    expect(postSearch).toHaveBeenCalledOnce()
  })

  it.each([
    ['times out', () => Promise.reject(new AxiosError('timeout', 'ECONNABORTED'))],
    ['is not understood', () => Promise.resolve([])],
  ])('reloads when the answer %s, as the key may be gone', async (_, answer) => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    vi.mocked(postJson).mockImplementation(answer)
    const store = useApiKeysStore()
    store.removal.attach()
    expect(await store.removal.run('abc')).toBe(false)
    expect(store.removal.error![0]).toEqual(rendersAs('Could not remove the API key.'))
    expect(postSearch).toHaveBeenCalledOnce()
  })
})
