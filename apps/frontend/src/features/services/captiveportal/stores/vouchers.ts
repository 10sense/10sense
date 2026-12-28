import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { saveText } from '@/lib/download'
import { actionSlice, dataSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import {
  DropResultSchema,
  GeneratedVouchersSchema,
  NameListSchema,
  VoucherListSchema,
  type GeneratedVoucher,
} from '@shared/zod/services/captiveportal.dto'

export type VoucherState = 'unused' | 'valid' | 'expired'

export interface Voucher {
  /** The voucher's code, which is its user name. */
  id: string
  group: string
  /** The voucher server it was listed from. */
  server: string
  state: VoucherState
  /** Validity in seconds, from the first login. */
  validity: number
  /** Times in milliseconds; `from` and `to` 0 while unused, `expires` 0 for never. */
  from: number
  to: number
  expires: number
}

export interface VoucherRequest {
  /** The voucher server to create them at. */
  server: string
  count: number
  /** Seconds. */
  validity: number
  /** Seconds from now; 0 for never. */
  expiresIn: number
  group: string
}

/** Ends a load of the vouchers in its error state, which is then the servers' (`providers.error`). */
class ProvidersNotLoaded extends Error {}

const stateOf = (state: string): VoucherState =>
  state === 'valid' || state === 'expired' ? state : 'unused'

/** As upstream's download: what a voucher needs to log in, in CSV. */
export function vouchersCsv(vouchers: readonly GeneratedVoucher[]): string {
  const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`
  const rows = vouchers.map((v) =>
    [v.username, v.password, v.vouchergroup, v.expirytime, v.validity].map(quote).join(',')
  )
  return ['username,password,vouchergroup,expirytime,validity', ...rows].join('\n') + '\n'
}

/**
 * Vouchers (VoucherController) of a voucher server, an authentication server
 * of type Voucher: listed by group, generated in batches whose passwords the
 * firewall returns only once, so they are saved as CSV straight away.
 */
export const useCaptivePortalVouchersStore = defineStore('services/captive-portal/vouchers', () => {
  const providers = dataSlice<string[]>({
    loadFailed: msg('services.captive_portal.vouchers.errors.providers'),
    async fetch() {
      return NameListSchema.parse(await getJson('/captiveportal/voucher/list_providers'))
    },
  })
  /** The voucher server shown; the first one unless chosen. */
  const chosen = ref('')
  const provider = computed(() =>
    providers.data?.includes(chosen.value) ? chosen.value : (providers.data?.[0] ?? '')
  )

  /** Every group's vouchers: upstream lists them a group at a time. */
  const list = listSlice<Voucher>({
    loadFailed: msg('services.captive_portal.vouchers.errors.load'),
    describeError: (error, what) =>
      (error instanceof ProvidersNotLoaded && providers.error) || failure(error, what),
    async fetch() {
      // Every time: a server may have been added, renamed or removed since.
      await providers.load()
      // Without the voucher servers the vouchers are not known: not "none".
      if (providers.error || !providers.data) throw new ProvidersNotLoaded()
      const server = provider.value
      if (!server) return []
      const groups = NameListSchema.parse(
        await getJson('/captiveportal/voucher/list_voucher_groups/{provider}', {
          provider: server,
        })
      )
      const lists = await Promise.all(
        groups.map(async (group) =>
          VoucherListSchema.parse(
            await getJson('/captiveportal/voucher/list_vouchers/{provider}/{group}', {
              provider: server,
              group,
            })
          ).map((row): Voucher => {
            const state = stateOf(row.state)
            const used = state !== 'unused'
            return {
              id: row.username,
              group,
              server,
              state,
              validity: row.validity,
              from: used ? row.starttime * 1000 : 0,
              to: used ? row.endtime * 1000 : 0,
              expires: row.expirytime * 1000,
            }
          })
        )
      )
      return lists.flat()
    },
  })

  const groups = computed(() => [...new Set(list.rows.map((row) => row.group))].sort())

  /**
   * The voucher server of the vouchers listed, which actions on them go to.
   * `provider` can be another one until its vouchers have loaded.
   */
  const listed = computed(() => list.rows[0]?.server ?? '')

  function choose(name: string) {
    chosen.value = name
    void list.load()
  }

  const generate = actionSlice<[request: VoucherRequest]>({
    failed: msg('services.captive_portal.vouchers.errors.generate'),
    done: ({ count, group }) =>
      msg('services.captive_portal.vouchers.notify.generated', { count, group }),
    async run({ server, count, validity, expiresIn, group }) {
      const response = await postJson(
        '/captiveportal/voucher/generate_vouchers/{provider}',
        {
          count,
          validity,
          // From now, or 0: upstream adds the current time, and answers with the moment.
          expirytime: expiresIn,
          vouchergroup: group,
        },
        { provider: server }
      )
      // Refused, without a reason.
      if (StatusResultSchema.safeParse(response).data?.status === 'error') return []
      const vouchers = GeneratedVouchersSchema.parse(response)
      if (vouchers.length === 0) return []
      saveText(vouchersCsv(vouchers), `${group.toLowerCase() || 'vouchers'}.csv`)
      await list.load()
    },
  })

  const expire = actionSlice<[id: string]>({
    key: (id) => id,
    failed: (id) => msg('services.captive_portal.vouchers.errors.expire', { id }),
    done: (id) => msg('services.captive_portal.vouchers.notify.expired', { id }),
    async run(username) {
      const response = await postJson(
        '/captiveportal/voucher/expire_voucher/{provider}',
        { username },
        { provider: listed.value }
      )
      if (StatusResultSchema.parse(response).status !== 'ok') return []
      await list.load()
    },
  })

  /** Expires several vouchers, one call each as upstream; stops at the first refusal. */
  const expireMany = actionSlice<[ids: string[]]>({
    failed: (ids) =>
      msg('services.captive_portal.vouchers.errors.expire_many', { count: ids.length }),
    done: (ids) =>
      msg('services.captive_portal.vouchers.notify.expired_many', { count: ids.length }),
    async run(usernames) {
      // A reload meanwhile may list another server's.
      const server = listed.value
      try {
        for (const username of usernames) {
          const response = await postJson(
            '/captiveportal/voucher/expire_voucher/{provider}',
            { username },
            { provider: server }
          )
          if (StatusResultSchema.parse(response).status !== 'ok') return []
        }
      } finally {
        // Some may have expired before a failure.
        await list.load()
      }
    },
  })

  const dropExpired = actionSlice<[group: string, server: string]>({
    failed: (group) => msg('services.captive_portal.vouchers.errors.drop_expired', { group }),
    done: (group) => msg('services.captive_portal.vouchers.notify.dropped_expired', { group }),
    async run(group, server) {
      const response = await postJson(
        '/captiveportal/voucher/drop_expired_vouchers/{provider}/{group}',
        {},
        { provider: server, group }
      )
      if (DropResultSchema.parse(response).status !== 'drop') return []
      await list.load()
    },
  })

  const dropGroup = actionSlice<[group: string]>({
    failed: (group) => msg('services.captive_portal.vouchers.errors.drop_group', { group }),
    done: (group) => msg('services.captive_portal.vouchers.notify.dropped_group', { group }),
    async run(group) {
      const response = await postJson(
        '/captiveportal/voucher/drop_voucher_group/{provider}/{group}',
        {},
        { provider: listed.value, group }
      )
      if (DropResultSchema.parse(response).status !== 'drop') return []
      await list.load()
    },
  })

  const isLoaded = computed(() => list.loaded)

  return {
    providers,
    provider,
    choose,
    list,
    groups,
    listed,
    isLoaded,
    generate,
    expire,
    expireMany,
    dropExpired,
    dropGroup,
  }
})
