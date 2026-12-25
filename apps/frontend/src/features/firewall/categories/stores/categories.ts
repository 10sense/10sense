import { defineStore } from 'pinia'
import { FirewallCategoryCategoriesCategoryItem } from '@shared/api/generated/rules/firewall'
import { getJson, postJson, postSearch } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { csvSlices, modelCheck, recordSlices } from '@/store/slices'
import { msg } from '@shared/i18n/message'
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
      rules: FirewallCategoryCategoriesCategoryItem,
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

  /**
   * The categories as CSV (name and colour, `;` separated), and back: keyed by
   * name.
   */
  const { exportCsv, importCsv } = csvSlices({
    download: '/firewall/category/download',
    upload: '/firewall/category/upload',
    fallbackName: 'categories.csv',
    exportFailed: msg('firewall.categories.errors.export'),
    importFailed: msg('firewall.categories.errors.import'),
    rowError: (row, message) => msg('firewall.categories.import.row_error', { row, message }),
    imported: (counts) => msg('firewall.categories.notify.imported', counts),
    reload: () => list.load(),
  })

  return { list, editor, removal, exportCsv, importCsv }
})
