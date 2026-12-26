import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'
import { rendered, rendersAs } from '@/tests/messages'
import getFixture from '@/tests/fixtures/settings/core-snapshots-get.json'
import searchFixture from '@/tests/fixtures/settings/core-snapshots-search.json'
import supportFixture from '@/tests/fixtures/settings/core-snapshots-is_supported.json'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import {
  SnapshotGetSchema,
  SnapshotRowSchema,
  SnapshotSearchSchema,
  SnapshotSupportSchema,
} from '@shared/zod/settings/backup/snapshots.dto'
import { useSnapshotsStore } from '../snapshots'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const uuid = searchFixture.rows[0]!.uuid
const row = searchFixture.rows[0]!

/** Answers of the GET endpoints; a test replaces the ones it is about. */
let answers: Record<string, () => unknown>
const toasts: unknown[] = []
const onNotify = (notification: unknown) => void toasts.push(notification)

beforeEach(() => {
  setActivePinia(createPinia())
  answers = {
    '/core/snapshots/is_supported': () => supportFixture,
    '/core/snapshots/get': () => ({ name: '20261210091400', uuid: '', note: '' }),
    '/core/snapshots/get/{uuid}': () => ({ ...getFixture, note: 'A note' }),
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path]!())
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok', result: 'done' })
  toasts.length = 0
  bus.on('notify', onNotify)
})
afterEach(() => bus.off('notify', onNotify))

const httpError = (status: number, data: unknown = {}) =>
  new AxiosError('failed', 'ERR', undefined, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const unsupported = () => ({ supported: false })
const requested = () => vi.mocked(getJson).mock.calls.map(([path]) => path)

describe('snapshot schemas', () => {
  it('parse the captured answers', () => {
    expect(SnapshotSupportSchema.parse(supportFixture)).toEqual({ supported: true })
    expect(SnapshotSearchSchema.parse(searchFixture).rows).toHaveLength(1)
    expect(SnapshotGetSchema.parse(getFixture)).toMatchObject({ uuid, name: 'default', note: '' })
    expect(SnapshotRowSchema.parse(getFixture)).toMatchObject({ active: 'NR' })
  })
})

describe('snapshots: list', () => {
  it('reads the rows', async () => {
    const store = useSnapshotsStore()
    await store.list.load()
    expect(store.supported).toBe(true)
    expect(store.list.rows).toEqual([
      {
        id: uuid,
        name: 'default',
        active: rendersAs('Now, on reboot'),
        isActive: true,
        onReboot: true,
        mountpoint: '/',
        size: '1.27G',
        created: new Date('2026-03-25T17:50:00Z'),
      },
    ])
  })

  it.each([
    ['N', 'Now', true, false],
    ['R', 'On reboot', true, true],
    ['NR', 'Now, on reboot', true, true],
    ['-', 'Not active', false, false],
    // Active on the next reboot only: set with bectl, not through the API.
    ['T', 'T', true, false],
  ])('says in words what "%s" means', async (active, words, isActive, onReboot) => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [{ ...row, active }] })
    const store = useSnapshotsStore()
    await store.list.load()
    expect(rendered(store.list.rows[0]!.active)).toBe(words)
    expect(store.list.rows[0]).toMatchObject({ isActive, onReboot })
  })

  it('asks for nothing else when the firewall does not use ZFS', async () => {
    answers['/core/snapshots/is_supported'] = unsupported
    const store = useSnapshotsStore()
    await store.list.load()
    expect(store.supported).toBe(false)
    expect(store.list.rows).toEqual([])
    expect(store.list.error).toBeNull()
    expect(requested()).toEqual(['/core/snapshots/is_supported'])
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('asks whether ZFS is used until it is, and then no more', async () => {
    answers['/core/snapshots/is_supported'] = unsupported
    const store = useSnapshotsStore()
    await store.list.load()
    answers['/core/snapshots/is_supported'] = () => supportFixture
    await store.list.load()
    await store.list.load()
    expect(requested()).toHaveLength(2)
    expect(store.list.rows).toHaveLength(1)
  })

  it('asks once for the list and a drawer that load together', async () => {
    const store = useSnapshotsStore()
    await Promise.all([store.list.load(), store.editor.open(uuid)])
    expect(requested().filter((path) => path.endsWith('is_supported'))).toHaveLength(1)
  })

  it.each([
    [httpError(500), 'Could not load the snapshots. The firewall reported an error (HTTP 500).'],
    [
      httpError(403),
      'Could not load the snapshots. The API key lacks the privilege for this action.',
    ],
  ])('says why it could not be loaded', async (error, message) => {
    vi.mocked(postSearch).mockRejectedValue(error)
    const store = useSnapshotsStore()
    await store.list.load()
    expect(store.list.error).toEqual(rendersAs(message))
    expect(store.list.loading).toBe(false)
  })

  it('does not know about ZFS when that could not be asked', async () => {
    answers['/core/snapshots/is_supported'] = () => {
      throw httpError(500)
    }
    const store = useSnapshotsStore()
    await store.list.load()
    expect(store.supported).toBeNull()
    expect(store.list.error).not.toBeNull()
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('does not let a slow load overwrite a newer one', async () => {
    let answerFirst!: (value: unknown) => void
    vi.mocked(postSearch)
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce({ rows: [{ ...row, name: 'newer' }] })
    const store = useSnapshotsStore()
    const first = store.list.load()
    await vi.waitFor(() => expect(postSearch).toHaveBeenCalled())
    await store.list.load()
    answerFirst({ rows: [{ ...row, name: 'older' }] })
    await first
    expect(store.list.rows.map(({ name }) => name)).toEqual(['newer'])
  })
})

describe('snapshots: editor', () => {
  it('opens a snapshot with its note', async () => {
    const store = useSnapshotsStore()
    await store.editor.open(uuid)
    expect(store.editor.detail).toMatchObject({
      id: uuid,
      form: { name: 'default', note: 'A note' },
      snapshot: { isActive: true, mountpoint: '/' },
    })
  })

  it('starts a new one with the name that the firewall proposes', async () => {
    const store = useSnapshotsStore()
    await store.editor.open()
    expect(store.editor.detail).toEqual({
      id: null,
      form: { name: '20261210091400', note: '' },
      // The proposal can be saved as it is.
      seeded: true,
      snapshot: null,
      unavailable: null,
    })
  })

  // Upstream answers with the proposal for a new snapshot.
  it.each([
    ['', { name: '20261210091400', uuid: '', note: '' }],
    [' (older release)', { name: '20261210091400', uuid: '' }],
  ])('notices that a snapshot does not exist%s', async (_, proposal) => {
    const store = useSnapshotsStore()
    answers['/core/snapshots/get/{uuid}'] = () => proposal
    await store.editor.open('gone')
    expect(store.editor.detail?.unavailable).toEqual(rendersAs('This entry was not found.'))
  })

  it.each([undefined, uuid])('asks for no snapshot without ZFS (id %s)', async (id) => {
    answers['/core/snapshots/is_supported'] = unsupported
    const store = useSnapshotsStore()
    await store.editor.open(id)
    expect(store.editor.detail?.unavailable).toEqual(
      rendersAs('Snapshots need a ZFS file system. This firewall does not use one.')
    )
    expect(requested()).toEqual(['/core/snapshots/is_supported'])
  })

  it('saves the name and the note, then reloads the list', async () => {
    const store = useSnapshotsStore()
    await store.editor.open(uuid)
    expect(await store.editor.save({ name: 'renamed', note: 'Other' })).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/snapshots/set/{uuid}',
      { name: 'renamed', note: 'Other' },
      { uuid }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(toasts).toEqual([
      { severity: 'success', message: rendersAs('Snapshot "renamed" saved.') },
    ])
  })

  it('creates a snapshot', async () => {
    const store = useSnapshotsStore()
    await store.editor.open()
    expect(await store.editor.save({ name: 'fresh', note: 'n' })).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith('/core/snapshots/add', {
      name: 'fresh',
      note: 'n',
    })
    expect(toasts).toEqual([
      { severity: 'success', message: rendersAs('Snapshot "fresh" created.') },
    ])
  })

  it('puts a rejected name on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { name: 'Invalid name specified' },
    })
    const store = useSnapshotsStore()
    await store.editor.open(uuid)
    expect(await store.editor.save({ name: 'a b', note: '' })).toBe(false)
    expect(store.editor.validations).toEqual({ name: 'Invalid name specified' })
    expect(store.editor.saveError).toBeNull()
    expect(postSearch).not.toHaveBeenCalled()
  })

  it.each([
    [
      { status: 'failed', result: 'cannot create: out of space' },
      'The firewall did not save the snapshot. bectl: cannot create: out of space',
    ],
    [{ status: 'failed' }, 'The firewall did not save the snapshot.'],
  ])('shows a refusal that belongs to no field', async (answer, message) => {
    vi.mocked(postJson).mockResolvedValue(answer)
    const store = useSnapshotsStore()
    await store.editor.open()
    expect(await store.editor.save({ name: 'x', note: '' })).toBe(false)
    expect(store.editor.saveError).toEqual(rendersAs(message))
    expect(store.editor.validations).toEqual({})
  })

  it('says why it could not be saved', async () => {
    vi.mocked(postJson).mockRejectedValue(httpError(403))
    const store = useSnapshotsStore()
    await store.editor.open(uuid)
    expect(await store.editor.save({ name: 'x', note: '' })).toBe(false)
    expect(store.editor.saving).toBe(false)
    expect(store.editor.saveError).toEqual(
      rendersAs('Could not save the snapshot. The API key lacks the privilege for this action.')
    )
  })
})

describe.each([
  {
    action: 'removal' as const,
    path: '/core/snapshots/del/{uuid}',
    failed: 'Could not remove the snapshot.',
    done: 'Snapshot "default" removed.',
  },
  {
    action: 'activation' as const,
    path: '/core/snapshots/activate/{uuid}',
    failed: 'Could not activate the snapshot.',
    done: 'The firewall boots into snapshot "default" on its next reboot.',
  },
])('snapshots: $action', ({ action, path, failed, done }) => {
  it('reloads the list', async () => {
    const store = useSnapshotsStore()
    expect(await store[action].run(uuid, 'default')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(path, {}, { uuid })
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(toasts).toEqual([{ severity: 'success', message: rendersAs(done) }])
  })

  it.each([
    [{ status: 'failed', result: 'dataset is busy' }, `${failed} dataset is busy`],
    [{ status: 'failed' }, failed],
  ])('says that the firewall refused', async (answer, message) => {
    vi.mocked(postJson).mockResolvedValue(answer)
    const store = useSnapshotsStore()
    expect(await store[action].run(uuid, 'default')).toBe(false)
    expect(store[action].error).toEqual(rendersAs(message))
    expect(postSearch).not.toHaveBeenCalled()
    expect(toasts).toEqual([])
  })

  it("shows the firewall's own message", async () => {
    vi.mocked(postJson).mockRejectedValue(
      httpError(500, { errorMessage: 'Cannot delete active snapshot' })
    )
    const store = useSnapshotsStore()
    expect(await store[action].run(uuid, 'default')).toBe(false)
    expect(store[action].error).toEqual(rendersAs('Cannot delete active snapshot'))
  })
})
