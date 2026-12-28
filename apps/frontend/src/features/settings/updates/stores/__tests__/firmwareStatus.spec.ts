import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { rendered, rendersAs } from '@/tests/messages'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import updates from '@/tests/fixtures/settings/core-firmware-status.handmade.json'
import { FirmwareStatusSchema } from '@shared/zod/settings/updates/firmwareStatus.dto'
import { useFirmwareStatusStore } from '../firmwareStatus'
import { useFirmwareJobStore } from '../job'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

/** A check that ran to its end and found nothing. */
const current = {
  ...none,
  status_msg: 'There are no updates available on the selected mirror.',
  product: { ...none.product, product_check: { connection: 'ok', last_check: 'Tue Dec 8' } },
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => (resolve = res))
  return { promise, resolve }
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(none)
})

describe('firmware status schema', () => {
  it('parses the captured answer of a firewall that has not checked', () => {
    expect(FirmwareStatusSchema.parse(none)).toEqual({
      status: 'none',
      status_msg: 'Firmware status requires to check for update first to provide more information.',
      product: expect.objectContaining({ product_check: null }),
    })
  })

  it('parses the answer of a check that found updates, and one that aborted', () => {
    expect(FirmwareStatusSchema.parse(updates).status).toBe('update')
    expect(
      FirmwareStatusSchema.parse({
        status: 'error',
        status_msg: 'Firmware status check was aborted.',
      })
    ).toEqual({ status: 'error', status_msg: 'Firmware status check was aborted.' })
  })
})

describe('firmware status store', () => {
  async function read(answer: unknown) {
    vi.mocked(getJson).mockResolvedValue(answer)
    const store = useFirmwareStatusStore()
    await store.load()
    return store
  }

  it('reads a firewall that never checked as unchecked, not as up to date', async () => {
    const store = await read(none)
    expect(getJson).toHaveBeenCalledExactlyOnceWith('/core/firmware/status')
    expect(store.status).toEqual({
      state: 'unchecked',
      message: {
        text: 'Firmware status requires to check for update first to provide more information.',
      },
      installed: '26.7.7',
      version: '',
      // The captured release list knows a newer release (updateStatus.spec).
      release: '26.7.10',
      reboot: false,
      instructions: '',
      changes: [],
      downloadSize: 0,
      mirror: expect.any(String),
      mirrorState: expect.any(String),
      licensedUntil: '',
    })
  })

  it('reads a check that ran and found nothing as current', async () => {
    const store = await read(current)
    expect(store.status).toEqual({
      state: 'current',
      message: { text: 'There are no updates available on the selected mirror.' },
      installed: '26.7.7',
      version: '',
      // The captured release list knows a newer release (updateStatus.spec).
      release: '26.7.10',
      reboot: false,
      instructions: '',
      changes: [],
      downloadSize: 0,
      mirror: expect.any(String),
      mirrorState: expect.any(String),
      licensedUntil: '',
    })
  })

  it('reads an empty check result, which PHP encodes as a list, as unchecked', async () => {
    const store = await read({ ...none, product: { ...none.product, product_check: [] } })
    expect(store.status?.state).toBe('unchecked')
  })

  it.each([
    ['update', 'updates'],
    ['upgrade', 'upgrade'],
    ['error', 'error'],
    ['something new', 'error'],
  ])('reads the status "%s" as %s', async (status, state) => {
    const store = await read({ ...updates, status })
    expect(store.status?.state).toBe(state)
  })

  const packages = (name: string, version: string) => ({
    ...updates,
    product_target: 'opnsense',
    all_packages: { [name]: { name, new: version } },
  })

  it('names the version an update installs: the new one of the product package', async () => {
    expect((await read(packages('opnsense', '26.7.11'))).status?.version).toBe('26.7.11')
  })

  it.each([
    ['only other packages change', packages('curl', '8.17.1')],
    ['the product package is removed', packages('opnsense', 'N/A')],
    ['the firewall lists no package, as a list', { ...updates, all_packages: [] }],
  ])('names no version when %s', async (_, answer) => {
    expect((await read(answer)).status?.version).toBe('')
  })

  it('lists what an update changes from the lists of the check, sorted by name', async () => {
    const store = await read(updates)
    expect(store.status?.changes).toEqual([
      { name: 'curl', kind: 'upgrade', current: '8.17.0', next: '8.17.1', repository: 'OPNsense' },
      {
        name: 'opnsense',
        kind: 'upgrade',
        current: '26.7.7',
        next: '26.7.8',
        repository: 'OPNsense',
      },
      { name: 'py313-babel', kind: 'new', current: '', next: '2.19.0', repository: 'OPNsense' },
    ])
  })

  it('reads every kind of change, the last list winning for a package in two', async () => {
    const pkg = (name: string, version: string) => ({ name, version, repository: 'OPNsense' })
    const store = await read({
      ...updates,
      new_packages: [pkg('a', '1')],
      reinstall_packages: [pkg('b', '2'), pkg('e', '5')],
      upgrade_packages: [{ name: 'Pkg10', current_version: '1', new_version: '2' }],
      downgrade_packages: [{ name: 'pkg9', current_version: '3', new_version: '2' }],
      remove_packages: [pkg('e', '5')],
    })
    expect(
      store.status?.changes.map(({ name, kind, current, next }) => [name, kind, current, next])
    ).toEqual([
      ['a', 'new', '', '1'],
      ['b', 'reinstall', '2', '2'],
      ['e', 'remove', '5', ''],
      // Natural order, case ignored, as upstream's strnatcasecmp.
      ['pkg9', 'downgrade', '3', '2'],
      ['Pkg10', 'upgrade', '1', '2'],
    ])
  })

  it('lists the sets of an upgrade, and nothing for the other states', async () => {
    const sets = [
      { name: 'kernel', current_version: '26.7', new_version: '27.1', repository: 'OPNsense' },
      { name: 'base', current_version: '26.7', new_version: '27.1', repository: 'OPNsense' },
    ]
    const store = await read({ ...updates, status: 'upgrade', upgrade_sets: sets })
    expect(store.status?.changes.map(({ name, kind }) => [name, kind])).toEqual([
      ['base', 'upgrade'],
      ['kernel', 'upgrade'],
    ])
    expect((await read({ ...updates, status: 'error' })).status?.changes).toEqual([])
  })

  it("sums the download: pkg's size, decimals kept, and the sizes of the sets", async () => {
    const MiB = 2 ** 20
    expect((await read(updates)).status?.downloadSize).toBeCloseTo(12.4 * MiB)
    const store = await read({
      ...updates,
      download_size: '239MiB',
      upgrade_packages: [
        { name: 'base', current_version: '1', new_version: '2', size: '98222936' },
        { name: 'kernel', current_version: '1', new_version: '2', size: 33622384 },
      ],
    })
    // What the firewall says for the same answer: "364.7MiB".
    expect((store.status!.downloadSize / MiB).toFixed(1)).toBe('364.7')
  })

  it('counts only the sets for an upgrade, and nothing for the other states', async () => {
    const sets = [{ name: 'base', current_version: '1', new_version: '2', size: '1024' }]
    expect(
      (await read({ ...updates, status: 'upgrade', upgrade_sets: sets })).status?.downloadSize
    ).toBe(1024)
    expect((await read({ ...updates, status: 'error' })).status?.downloadSize).toBe(0)
  })

  it('names the mirror in use, without the place of a subscription key', async () => {
    expect((await read(updates)).status?.mirror).toBe(
      'https://pkg.opnsense.org/FreeBSD:15:amd64/26.7'
    )
    const product = {
      ...updates.product,
      product_mirror: 'https://x.invalid/${SUBSCRIPTION}/FreeBSD:15',
    }
    expect((await read({ ...updates, product })).status?.mirror).toBe(
      'https://x.invalid/FreeBSD:15'
    )
  })

  it('reads the license end of a business edition as written, and none otherwise', async () => {
    const product = { ...updates.product, product_license: { valid_to: '2027-06-30' } }
    expect((await read({ ...updates, product })).status?.licensedUntil).toBe('2027-06-30')
    const community = { ...updates.product, product_license: [] }
    expect((await read({ ...updates, product: community })).status?.licensedUntil).toBe('')
  })

  it.each([
    ['reached and trusted', { connection: 'ok', repository: 'ok' }, 'ok'],
    ['not resolved', { status: 'error', connection: 'unresolved', repository: 'ok' }, 'error'],
    ['not trusted', { status: 'error', connection: 'ok', repository: 'untrusted' }, 'error'],
    [
      'given up before it got there',
      { status: 'error', connection: undefined, repository: undefined },
      'unknown',
    ],
  ])('reads a mirror %s', async (_, more, state) => {
    expect((await read({ ...updates, ...more })).status?.mirrorState).toBe(state)
  })

  it('knows nothing of the mirror before a check', async () => {
    expect((await read(none)).status?.mirrorState).toBe('unknown')
  })

  it('takes a list that PHP encoded as an object for no list', async () => {
    const store = await read({ ...updates, new_packages: {}, upgrade_packages: {} })
    expect(store.status?.changes).toEqual([])
  })

  it('knows whether the update reboots the firewall', async () => {
    expect((await read({ ...updates, status_reboot: '1' })).status?.reboot).toBe(true)
    expect((await read({ ...updates, status_reboot: '0' })).status?.reboot).toBe(false)
  })

  it('names the major release of an upgrade, with its instructions as plain text', async () => {
    const store = await read({
      ...updates,
      status: 'upgrade',
      upgrade_major_version: '27.1',
      upgrade_major_message:
        '<p>Read the <a href="https://example.invalid">notes</a> for 27.1.</p> <ul><li>Back up &amp; wait.</li></ul>',
    })
    expect(store.status?.version).toBe('27.1')
    expect(store.status?.instructions).toBe('Read the notes for 27.1.\nBack up & wait.')
  })

  it('shows the message of the firewall verbatim, and says when there is none', async () => {
    expect((await read(updates)).status?.message).toEqual({ text: updates.status_msg })
    expect((await read({ ...updates, status_msg: undefined })).status?.message).toEqual(
      rendersAs('The firewall did not report the result of the update check.')
    )
  })

  it('drops the status when a read fails after an earlier one: nothing stale is kept', async () => {
    const store = await read(updates)
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    await store.load()
    expect(store.status).toBeNull()
    expect(rendered(store.error)).toContain('Could not read the result of the update check.')
    expect(store.loading).toBe(false)
    vi.mocked(getJson).mockResolvedValue(none)
    await store.load()
    expect(store.error).toBeNull()
    expect(store.status?.state).toBe('unchecked')
  })

  it('keeps the newest of two answers', async () => {
    const first = deferred<unknown>()
    vi.mocked(getJson).mockReturnValueOnce(first.promise)
    const store = useFirmwareStatusStore()
    const slow = store.load()
    vi.mocked(getJson).mockResolvedValueOnce(current)
    await store.load()
    first.resolve(updates)
    await slow
    expect(store.status?.state).toBe('current')
    expect(store.loading).toBe(false)
  })

  /** Runs a job as far as the job store shows it. */
  const jobIs = async (state: 'starting' | 'running' | 'done' | 'failed') => {
    useFirmwareJobStore().status = state
    await Promise.resolve()
  }

  it('keeps the old result while a job runs, also when asked to read again', async () => {
    const store = await read(current)
    await jobIs('running')
    expect(store.status?.state).toBe('current')
    // The check has deleted the result: the firewall now says it never checked.
    vi.mocked(getJson).mockResolvedValue(none)
    await store.load()
    expect(store.status?.state).toBe('current')
    await jobIs('done')
    await vi.waitFor(() => expect(store.status?.state).toBe('unchecked'))
  })

  it('keeps the status of a job that was asked for and never started', async () => {
    const store = await read(current)
    await jobIs('starting')
    await jobIs('failed')
    expect(store.status?.state).toBe('current')
  })

  it.each(['done', 'failed'] as const)('reads again when a job ends as %s', async (ended) => {
    const store = await read(current)
    await jobIs('running')
    // The firewall holds no result: the check was cut short.
    vi.mocked(getJson).mockResolvedValue(none)
    await jobIs(ended)
    await vi.waitFor(() => expect(store.status?.state).toBe('unchecked'))
  })

  it('shows no old result when the read after a given-up job fails', async () => {
    const store = await read(current)
    await jobIs('running')
    vi.mocked(getJson).mockRejectedValue(new Error('offline'))
    await jobIs('failed')
    await vi.waitFor(() => expect(store.error).not.toBeNull())
    expect(store.status).toBeNull()
  })

  it('does not take a read that began before the job for the result', async () => {
    const early = deferred<unknown>()
    vi.mocked(getJson).mockReturnValueOnce(early.promise)
    const store = useFirmwareStatusStore()
    const reading = store.load()
    await jobIs('running')
    early.resolve(current)
    await reading
    expect(store.status).toBeNull()
  })

  it('reads again when a job ends only if the status was asked for', async () => {
    useFirmwareStatusStore()
    await jobIs('running')
    await jobIs('done')
    expect(getJson).not.toHaveBeenCalled()
  })
})
