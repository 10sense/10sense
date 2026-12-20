import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getJson } from '@/lib/api'
import none from '@/tests/fixtures/settings/core-firmware-status.json'
import updates from '@/tests/fixtures/settings/core-firmware-status.handmade.json'
import { readUpdateStatus, updateNews } from '../updateStatus'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))

/** The captured answer (26.7.7 installed, 26.7.10 in the release list), with product fields changed. */
function withProduct<T extends { product: object }>(answer: T, product: Record<string, unknown>) {
  return { ...answer, product: { ...answer.product, ...product } }
}

/** A check that ran to its end and found nothing. */
const current = withProduct(none, { product_check: { last_check: 'Tue Dec 8' } })

const upgrade = {
  ...none,
  status: 'upgrade',
  upgrade_major_version: '27.1',
  upgrade_sets: [{ name: 'base', current_version: '26.7.7', new_version: '27.1' }],
  product: { ...none.product, product_check: { upgrade_sets: [{ name: 'base' }] } },
}

async function read(answer: unknown) {
  vi.mocked(getJson).mockResolvedValue(answer)
  return readUpdateStatus()
}

beforeEach(() => vi.mocked(getJson).mockReset())

describe('readUpdateStatus', () => {
  it('reads GET core/firmware/status, passing the request options on', async () => {
    vi.mocked(getJson).mockResolvedValue(none)
    await readUpdateStatus({ retry: false })
    expect(getJson).toHaveBeenCalledWith('/core/firmware/status', undefined, undefined, {
      retry: false,
    })
  })

  it('names a release newer than the installed one, whatever the check found', async () => {
    expect((await read(none)).release).toBe('26.7.10')
    expect((await read(current)).release).toBe('26.7.10')
    expect((await read({ ...current, status: 'error' })).release).toBe('26.7.10')
  })

  it('compares with the installed version without its patch suffix, as upstream', async () => {
    const latest = { product_latest: '26.7.9' }
    for (const installed of ['26.7.9', '26.7.9_2', '26.7.9p1']) {
      expect(
        (await read(withProduct(none, { ...latest, product_version: installed }))).release
      ).toBe('')
    }
    expect(
      (await read(withProduct(none, { ...latest, product_version: '26.7.8_1' }))).release
    ).toBe('26.7.9')
  })

  it('names no release on a development product, or without a release list', async () => {
    expect((await read(withProduct(none, { product_id: 'opnsense-devel' }))).release).toBe('')
    expect((await read(withProduct(none, { product_latest: undefined }))).release).toBe('')
    expect((await read({ status: 'error', status_msg: 'aborted' })).release).toBe('')
  })
})

describe('updateNews', () => {
  it('offers a major release first, with its version', async () => {
    expect(updateNews(await read(upgrade))).toEqual({ kind: 'upgrade', version: '27.1' })
  })

  it('offers updates found by the check over news of a release', async () => {
    const status = await read(updates)
    expect(status.release).not.toBe('')
    expect(updateNews(status)).toEqual({ kind: 'updates', version: status.version })
  })

  it('offers news of a release when the check found nothing, or none is known', async () => {
    expect(updateNews(await read(current))).toEqual({ kind: 'release', version: '26.7.10' })
    expect(updateNews(await read(none))).toEqual({ kind: 'release', version: '26.7.10' })
    expect(updateNews(await read({ ...current, status: 'error' }))).toEqual({
      kind: 'release',
      version: '26.7.10',
    })
  })

  it('says that no check result is there, when there is no news of a release', async () => {
    const latest = { product_latest: '26.7.7' }
    expect(updateNews(await read(withProduct(none, latest)))).toEqual({
      kind: 'unchecked',
      version: '',
    })
    // News of a release goes first.
    expect(updateNews(await read(none)).kind).toBe('release')
  })

  it('offers nothing otherwise', async () => {
    const latest = { product_latest: '26.7.7' }
    expect(updateNews(await read(withProduct(current, latest)))).toEqual({
      kind: 'none',
      version: '',
    })
    expect(
      updateNews(await read(withProduct(current, { product_id: 'opnsense-devel' }))).kind
    ).toBe('none')
    // A failed check: the Status page says why.
    expect(updateNews(await read({ status: 'error', status_msg: 'aborted' })).kind).toBe('none')
    expect(updateNews(await read(withProduct({ ...current, status: 'error' }, latest))).kind).toBe(
      'none'
    )
    expect(updateNews(null).kind).toBe('none')
  })
})
