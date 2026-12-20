import { useTranslation } from 'i18next-vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { shownValue, type ShaperRecord } from './stores/shaper'

/** Which list: its texts are under `firewall.shaper.<list>`. */
export type ShaperList = 'pipes' | 'queues' | 'rules'

interface ColumnOptions {
  /** Upstream hides it at first. */
  hidden?: boolean
  /** A BooleanField: Yes or No. */
  flag?: boolean
  /** Shown as `! value` when this flag is set (a rule's `source_not`). */
  not?: string
}

/**
 * A list's columns of single fields, titled by the field's label, as listed:
 * an option's label rather than its value. Call it in a component's setup.
 */
export function useFieldColumns(list: ShaperList) {
  const { t } = useTranslation()
  const { label } = useFieldText(`firewall.shaper.${list}`)
  return (key: string, options: ColumnOptions = {}): DataColumn<ShaperRecord> => ({
    key,
    title: label(key),
    value(record) {
      if (options.flag) return t(record.fields[key] === '1' ? 'common.yes' : 'common.no')
      const value = shownValue(record, key)
      return options.not && record.fields[options.not] === '1' ? `! ${value}` : value
    },
    ...(options.hidden && { hidden: true }),
  })
}
