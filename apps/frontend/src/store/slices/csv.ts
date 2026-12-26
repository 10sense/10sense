import { postJson, type GetPath, type PostPath } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import type { Message } from '@shared/i18n/message'
import { CsvImportResultSchema } from '@shared/zod/common.dto'
import { actionSlice } from './action'
import type { ApplySlice } from './apply'
import { notifyDone } from './notify'

export interface CsvOptions {
  /** Answers the records as CSV. */
  download: GetPath
  /** Takes CSV as `{ payload }` and answers `CsvImportResult`. */
  upload: PostPath
  /** The file's name when the firewall gives none, e.g. `categories.csv`. */
  fallbackName: string
  exportFailed: Message
  importFailed: Message
  /** A row the firewall refused, counted from 1. */
  rowError(row: number, message: string): Message
  imported(counts: { inserted: number; updated: number }): Message
  /** After rows were saved: the list again. */
  reload(): Promise<unknown>
  /**
   * The source that saved rows are left to apply: `imported` is then also listed
   * in its changes. Without it, they are live once saved.
   */
  apply?: ApplySlice
}

/**
 * Export and import of a model's records as CSV (`exportCsv`, `importCsv`),
 * for `ImportExport`. The firewall saves the rows it accepts and names the
 * others: the import fails with them, after reloading what it saved. A clean
 * import is notified, and with `apply` also listed there if it saved anything.
 */
export function csvSlices(options: CsvOptions) {
  const exportCsv = actionSlice<[]>({
    failed: options.exportFailed,
    failure: downloadFailure,
    async run() {
      await downloadFile(options.download, undefined, { fallbackName: options.fallbackName })
    },
  })

  const importCsv = actionSlice<[payload: string]>({
    failed: options.importFailed,
    async run(payload) {
      const result = CsvImportResultSchema.parse(await postJson(options.upload, { payload }))
      const changed = result.inserted + result.updated > 0
      if (changed) await options.reload()
      const rejected = result.validations.map(({ sequence, message }) =>
        options.rowError(Number(sequence) + 1, message)
      )
      if (rejected.length > 0) {
        // What was saved is pending all the same; only the error says so.
        if (changed) options.apply?.mark()
        return rejected
      }
      notifyDone(
        {
          severity: 'success',
          message: options.imported({ inserted: result.inserted, updated: result.updated }),
        },
        changed ? options.apply : undefined
      )
    },
  })

  return { exportCsv, importCsv }
}
