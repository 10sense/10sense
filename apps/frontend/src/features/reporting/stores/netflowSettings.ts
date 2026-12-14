import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { actionSlice, saveOutcome, settingsFormSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  optionsOf,
  selectedListOf,
  selectedOf,
  StatusResultSchema,
  type Option,
} from '@shared/zod/common.dto'
import { NetflowConfigSchema } from '@shared/zod/reporting/netflow.dto'

export interface NetflowForm {
  interfaces: string[]
  egress_only: string[]
  enable: boolean
  version: string
  targets: string[]
  activeTimeout: string
  inactiveTimeout: string
}

export interface NetflowOptions {
  interfaces: Option[]
  egress_only: Option[]
  version: Option[]
}

/** The firewall itself as a destination: it adds this when it collects the data. */
const LOCAL_TARGET = '127.0.0.1:2056'

/** What NetFlow captures (OPNsense\Diagnostics\Api\NetflowController). */
export const useNetflowSettingsStore = defineStore('reporting/netflow/settings', () => {
  const settings = settingsFormSlice<NetflowForm, NetflowOptions>({
    errors: {
      load: msg('reporting.netflow.capture.errors.load'),
      save: msg('reporting.netflow.capture.errors.save'),
      rejected: msg('reporting.netflow.capture.errors.rejected'),
    },
    saved: 'reporting.netflow.capture.saved',
    id: 'settings:netflow',
    async read() {
      const { netflow } = NetflowConfigSchema.parse(await getJson('/diagnostics/netflow/getconfig'))
      const { capture, collect, activeTimeout, inactiveTimeout } = netflow
      return {
        form: {
          interfaces: selectedListOf(capture.interfaces),
          egress_only: selectedListOf(capture.egress_only),
          enable: collect.enable === '1',
          version: selectedOf(capture.version),
          targets: selectedListOf(capture.targets),
          activeTimeout,
          inactiveTimeout,
        },
        options: {
          interfaces: optionsOf(capture.interfaces),
          egress_only: optionsOf(capture.egress_only),
          version: optionsOf(capture.version),
        },
      }
    },
    async write(form) {
      const { saved, validations = {} } = saveOutcome(
        await postJson('/diagnostics/netflow/setconfig', {
          netflow: {
            capture: {
              interfaces: form.interfaces.join(','),
              egress_only: form.egress_only.join(','),
              version: form.version,
              targets: form.targets.join(','),
            },
            collect: { enable: form.enable ? '1' : '0' },
            activeTimeout: form.activeTimeout,
            inactiveTimeout: form.inactiveTimeout,
          },
        }),
        'netflow'
      )
      if (saved && form.enable && !form.targets.some((target) => target.includes(LOCAL_TARGET))) {
        form.targets = [...form.targets, LOCAL_TARGET]
      }
      return {
        saved,
        // "capture.interfaces" and "collect.enable" are fields of the form.
        validations: Object.fromEntries(
          Object.entries(validations).map(([path, message]) => [
            path.replace(/^(capture|collect)\./, ''),
            message,
          ])
        ),
      }
    },
    reconfigure: () =>
      postJson('/diagnostics/netflow/reconfigure', {}, undefined, { timeout: 60_000 }),
  })

  /** Erases what was collected on the firewall. */
  const reset = actionSlice<[]>({
    failed: msg('reporting.netflow.reset.failed'),
    done: msg('reporting.netflow.reset.done'),
    async run() {
      const response = await postJson('/diagnostics/netflow/reset', {}, undefined, {
        timeout: 60_000,
      })
      if (StatusResultSchema.parse(response).status.trim() !== 'OK') return []
    },
  })

  return { settings, reset }
})
