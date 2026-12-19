import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { downloadFailure, downloadFile } from '@/lib/download'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, modelCheck, recordSlices } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { CsvImportResultSchema } from '@shared/zod/common.dto'
import { CategorySearchSchema, type CategorySearchRow } from '@shared/zod/firewall/category.dto'
import { categoryModel } from '../models'

export interface Category {
  id: string
  name: string
  /** Added by the firewall for a name that rules use; removed once unused. */
  auto: boolean
  /** Six hex digits without `#`, or empty. */
  color: string
}

function toCategory(row: CategorySearchRow): Category {
  return { id: row.uuid, name: row.name, auto: row.auto === '1', color: row.color }
}

/**
 * Firewall categories (CategoryController), which group rules and aliases.
 * A change is live once saved: there is nothing to apply.
 */
export const useCategoriesStore = defineStore('firewall/categories', () => {
  const { list, editor, removal } = recordSlices<Category>({
    list: {
      loadFailed: msg('firewall.categories.errors.load'),
      async fetch() {
        const { rows } = CategorySearchSchema.parse(
          await postSearch('/firewall/category/search_item')
        )
        return rows.map(toCategory)
      },
    },
    editor: {
      fields: schemaFields(categoryModel),
      verify: modelCheck({
        module: 'firewall',
        controller: 'category',
        path: 'categories.category',
      }),
      node: 'category',
      get: (id) =>
        id
          ? getJson('/firewall/category/get_item/{uuid}', { uuid: id })
          : getJson('/firewall/category/get_item'),
      set: (id, body) =>
        id
          ? postJson('/firewall/category/set_item/{uuid}', body, { uuid: id })
          : postJson('/firewall/category/add_item', body),
      errors: {
        load: msg('firewall.categories.errors.load_one'),
        save: msg('firewall.categories.errors.save'),
        rejected: msg('firewall.categories.errors.rejected'),
      },
      notify: {
        created: 'firewall.categories.notify.created',
        saved: 'firewall.categories.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/firewall/category/del_item/{uuid}', {}, { uuid }),
    removeFailed: msg('firewall.categories.errors.remove'),
    removed: (name) => msg('firewall.categories.notify.removed', { name }),
  })

  /** Downloads the categories as CSV (name and colour, `;` separated). */
  const exportCsv = actionSlice<[]>({
    failed: msg('firewall.categories.errors.export'),
    failure: downloadFailure,
    async run() {
      await downloadFile('/firewall/category/download', undefined, {
        fallbackName: 'categories.csv',
      })
    },
  })

  /**
   * Adds and updates categories from CSV, as exported (keyed by name). The
   * firewall saves the rows it accepts and names the others.
   */
  const importCsv = actionSlice<[payload: string]>({
    failed: msg('firewall.categories.errors.import'),
    async run(payload) {
      const result = CsvImportResultSchema.parse(
        await postJson('/firewall/category/upload', { payload })
      )
      if (result.inserted + result.updated > 0) await list.load()
      const rejected = result.validations.map(({ sequence, message }) =>
        msg('firewall.categories.import.row_error', { row: Number(sequence) + 1, message })
      )
      if (rejected.length > 0) return rejected
      bus.emit('notify', {
        severity: 'success',
        message: msg('firewall.categories.notify.imported', {
          inserted: result.inserted,
          updated: result.updated,
        }),
      })
    },
  })

  return { list, editor, removal, exportCsv, importCsv }
})
