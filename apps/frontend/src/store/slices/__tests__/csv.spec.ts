import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { applySlice, csvSlices, type ApplySlice } from '..'

const reload = vi.fn<() => Promise<void>>()
let emit = vi.spyOn(bus, 'emit')
beforeEach(() => {
  api.postJson.mockReset()
  reload.mockReset().mockResolvedValue(undefined)
  emit = vi.spyOn(bus, 'emit')
})
afterEach(() => emit.mockRestore())

const notifications = () =>
  emit.mock.calls.filter(([type]) => type === 'notify').map((call: unknown[]) => call[1])

const makeCsv = (apply?: ApplySlice) =>
  csvSlices({
    download: '/firewall/category/download',
    upload: '/firewall/category/upload',
    fallbackName: 'things.csv',
    exportFailed: text('Could not export.'),
    importFailed: text('Could not import.'),
    rowError: (row, message) => text(`Row ${row}: ${message}`),
    imported: ({ inserted, updated }) => text(`Added ${inserted}, updated ${updated}.`),
    reload,
    apply,
  })

const imported = (message: string) => ({ severity: 'success', message: text(message) })

describe('csvSlices', () => {
  it('notifies an import without a source to apply', async () => {
    api.postJson.mockResolvedValueOnce({ inserted: 2, updated: 1, validations: [] })
    expect(await makeCsv().importCsv.run('csv')).toBe(true)
    expect(reload).toHaveBeenCalledOnce()
    expect(notifications()).toEqual([imported('Added 2, updated 1.')])
  })

  describe('with a source to apply', () => {
    const make = () => {
      const apply = applySlice({
        applied: 'routing.routes.apply.applied',
        id: 'apply:routes',
        run: async () => ({ status: 'ok' }),
      })
      const mark = vi.spyOn(apply, 'mark')
      return { apply, mark, importCsv: makeCsv(apply).importCsv }
    }

    it.each([
      ['added', { inserted: 2, updated: 0 }, 'Added 2, updated 0.'],
      ['updated', { inserted: 0, updated: 1 }, 'Added 0, updated 1.'],
    ])('lists an import that %s rows in the source and notifies it', async (_, counts, message) => {
      const { apply, mark, importCsv } = make()
      api.postJson.mockResolvedValueOnce({ ...counts, validations: [] })
      expect(await importCsv.run('csv')).toBe(true)
      expect(reload).toHaveBeenCalledOnce()
      expect(mark).toHaveBeenCalledOnce()
      expect(apply.pending).toBe(true)
      expect(apply.changes).toEqual([imported(message)])
      expect(notifications()).toEqual([imported(message)])
    })

    it.each([
      ['leaves the rows saved to apply', 1, true],
      ['leaves the source alone when none was saved', 0, false],
    ])('fails with the rows refused, and %s', async (_, inserted, pending) => {
      const { apply, mark, importCsv } = make()
      api.postJson.mockResolvedValueOnce({
        inserted,
        updated: 0,
        validations: [{ sequence: 1, message: 'Already exists.' }],
      })
      expect(await importCsv.run('csv')).toBe(false)
      expect(rendered(importCsv.error)).toBe('Could not import. Row 2: Already exists.')
      expect(reload).toHaveBeenCalledTimes(inserted)
      expect(mark).toHaveBeenCalledTimes(inserted)
      expect(apply.pending).toBe(pending)
      expect(apply.changes).toEqual([])
      expect(notifications()).toEqual([])
    })

    it('notifies an import that saved nothing, and leaves the source alone', async () => {
      const { apply, importCsv } = make()
      api.postJson.mockResolvedValueOnce({ inserted: 0, updated: 0, validations: [] })
      expect(await importCsv.run('csv')).toBe(true)
      expect(reload).not.toHaveBeenCalled()
      expect(apply.pending).toBe(false)
      expect(apply.changes).toEqual([])
      expect(notifications()).toEqual([imported('Added 0, updated 0.')])
    })
  })
})
