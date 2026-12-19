import { shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  NtpServerGetSchema,
  NtpServerRowsSchema,
  type NtpServer,
} from '@shared/zod/services/ntpd.dto'
import { getJson, postJson } from '@/lib/api'
import type { ModelValues } from '@/lib/modelForm'
import { actionSlice, editorSlice, listSlice, type ModelDetail } from '@/store/slices'
import { isPoolHost } from '../models'
import { useNtpdServiceStore } from './service'

const flags = ['prefer', 'pool', 'iburst', 'noselect'] as const

/**
 * The time servers (the plugin's `ntp_servers`: the table of the legacy
 * services_ntpd.php). Saving and removing take effect at once, as on that page:
 * ntpd restarts. Without any server, ntpd does not run.
 */
export const useNtpdServersStore = defineStore('services/ntpd/servers', () => {
  // A change restarts ntpd, and the first server or the removal of the last turns it on or off.
  const service = useNtpdServiceStore()
  const reload = async () => {
    await Promise.all([list.load(), service.status.load()])
  }

  /** The firewall does not have the os-10sense plugin. */
  const missing = shallowRef(false)

  const list = listSlice<NtpServer>({
    loadFailed: msg('services.network_time.servers.errors.load'),
    async fetch() {
      try {
        const rows = NtpServerRowsSchema.parse(await getJson('/tensense/ntp_servers/search')).rows
        missing.value = false
        return rows
      } catch (error) {
        missing.value = isAxiosError(error) && error.response?.status === 404
        throw error
      }
    },
  })

  const editor = editorSlice<ModelValues, ModelDetail>({
    errors: {
      load: msg('services.network_time.servers.errors.load_one'),
      save: msg('services.network_time.servers.errors.save'),
      rejected: msg('services.network_time.servers.errors.rejected'),
    },
    notify: {
      created: 'services.network_time.servers.notify.created',
      saved: 'services.network_time.servers.notify.saved',
    },
    prefix: 'server',
    async read(id) {
      const server = id
        ? NtpServerGetSchema.parse(await getJson('/tensense/ntp_servers/get/{host}', { host: id }))
            .server
        : undefined
      const form: ModelValues = {
        host: server?.host ?? '',
        // A new server starts as upstream's empty row: no options.
        ...Object.fromEntries(flags.map((flag) => [flag, server?.[flag] === '1'])),
      }
      return { id: id ?? null, form, options: {} }
    },
    write: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ntp_servers/add', { server: wireForm(form) })
        : postJson('/tensense/ntp_servers/set/{host}', { server: wireForm(form) }, { host: id }),
    // What the plugin would refuse, as the user types: the same checks as a save, without saving.
    verify: ({ id }, form) =>
      id === null
        ? postJson('/tensense/ntp_servers/validate', { server: wireForm(form) })
        : postJson(
            '/tensense/ntp_servers/validate/{host}',
            { server: wireForm(form) },
            { host: id }
          ),
    describe: (form) => String(form.host ?? ''),
    onSaved: () => reload(),
  })

  /** `host` is also the id. */
  const removal = actionSlice<[host: string]>({
    failed: (host) => msg('services.network_time.servers.errors.remove', { host }),
    done: (host) => msg('services.network_time.servers.notify.removed', { host }),
    async run(host) {
      const { result } = SaveResultSchema.parse(
        await postJson('/tensense/ntp_servers/del/{host}', {}, { host })
      )
      if (result !== 'deleted') return []
      await reload()
    },
  })

  return { missing, list, editor, removal }
})

/** What a save sends: the host, and each option as "0"/"1" (a pool.ntp.org host is a pool). */
export function wireForm(form: ModelValues): Record<string, string> {
  const host = String(form.host ?? '').trim()
  return {
    host,
    ...Object.fromEntries(
      flags.map((flag) => [
        flag,
        form[flag] === true || (flag === 'pool' && isPoolHost(host)) ? '1' : '0',
      ])
    ),
  }
}
