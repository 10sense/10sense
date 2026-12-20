import { defineStore } from 'pinia'
import { computed } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, dataSlice, type ActionSlice, type DataSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { MigrationCountSchema, MigrationFlushSchema } from '@shared/zod/firewall/migration.dto'
import { migrationKinds, type MigrationKind } from '../migration'

// The migration assistant (Firewall MigrationController): the legacy rules
// left, as CSV for the new pages' import, and their removal.
//
// Upstream notes:
// - The menu shows the assistant only while legacy rules or legacy outbound
//   NAT rules are left; its tabs, only those with rules left.
// - The CSV is in the form the new pages import, uuids included.
// - A removal deletes every legacy rule of the kind and saves the
//   configuration at once; it is refused while the firewall is read only.

const endpoints = {
  rules: {
    count: '/firewall/migration/count_rules',
    download: '/firewall/migration/download_rules',
    flush: '/firewall/migration/flush',
    fallbackName: 'legacy-rules.csv',
  },
  outbound: {
    count: '/firewall/migration/count_outbound',
    download: '/firewall/migration/download_outbound',
    flush: '/firewall/migration/flush_outbound',
    fallbackName: 'legacy-outbound-nat.csv',
  },
} as const

/** One kind of legacy rules: how many are left, their CSV, and their removal. */
export interface MigrationSlices {
  count: DataSlice<number, []>
  exportCsv: ActionSlice<[]>
  remove: ActionSlice<[]>
}

export const useMigrationStore = defineStore('firewall/migration', () => {
  function slices(kind: MigrationKind): MigrationSlices {
    const endpoint = endpoints[kind]
    const count = dataSlice<number>({
      loadFailed: msg('firewall.migration.errors.load'),
      fetch: async () => MigrationCountSchema.parse(await getJson(endpoint.count)).count,
    })
    return {
      count,
      exportCsv: actionSlice<[]>({
        failed: msg(`firewall.migration.${kind}.errors.export`),
        failure: downloadFailure,
        run: () =>
          downloadFile(endpoint.download, undefined, { fallbackName: endpoint.fallbackName }),
      }),
      remove: actionSlice<[]>({
        failed: msg(`firewall.migration.${kind}.errors.remove`),
        async run() {
          try {
            const { status } = MigrationFlushSchema.parse(await postJson(endpoint.flush, {}))
            if (status !== 'ok') return []
          } finally {
            await count.load()
          }
        },
      }),
    }
  }
  const kinds = Object.fromEntries(migrationKinds.map((kind) => [kind, slices(kind)])) as Record<
    MigrationKind,
    MigrationSlices
  >

  /** The kinds with legacy rules left, in the tabs' order: the menu shows the assistant while any are. */
  const pending = computed(() => migrationKinds.filter((kind) => (kinds[kind].count.data ?? 0) > 0))

  /** Counts the legacy rules of each kind again. */
  const loadCounts = () => Promise.all(migrationKinds.map((kind) => kinds[kind].count.load()))

  return { kinds, pending, loadCounts }
})
