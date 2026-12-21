import { computed } from 'vue'
import { usePppListStore } from '../stores/ppps'

interface PppRecordForm {
  readonly saved: { password_set?: boolean } | null | undefined
  closeAfter(action: () => Promise<boolean>): Promise<void>
}

/**
 * What a link's drawer and a modem's both know of their record: the interface
 * assigned to it, its stored password, and its removal, which closes the drawer.
 */
export function usePppRecord(id: () => string | undefined, form: PppRecordForm) {
  const { list, removal } = usePppListStore()
  return {
    /** The interface on it, e.g. wan: it keeps its type, and it is not removed. */
    assigned: computed(() => list.rows.find((row) => row.id === id())?.assigned ?? null),
    /** It has a password stored, which an empty field keeps. */
    hasPassword: computed(() => !!id() && (form.saved?.password_set ?? false)),
    remove(device: string) {
      void form.closeAfter(() => removal.run(device))
    },
  }
}
