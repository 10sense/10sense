import { defineStore } from 'pinia'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { actionSlice, applySlice, dataSlice, serviceControlSlice } from '@/store/slices'
import { msg, text } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'

/** Downloading every enabled ruleset can take minutes. */
const DOWNLOAD = { timeout: 600_000 }

/**
 * Upstream answers with configd's output, "OK" followed by blank lines, where
 * other services say "ok"; anything else is why it failed, e.g. "template error".
 */
function normalized(response: unknown) {
  const status = StatusResultSchema.parse(response).status.trim()
  return { status: status.toLowerCase() === 'ok' ? 'ok' : status }
}

/**
 * Suricata itself (OPNsense\IDS\Api\ServiceController). Rule changes (rules,
 * rulesets, user rules, policies, adjustments) apply with `reload_rules`, as
 * upstream's Rules and User defined tabs: the rules are installed again and
 * Suricata reloads them without a restart. Upstream's policy page applies with
 * `reconfigure`, which also restarts Suricata: not needed for rules. Saving the
 * settings reconfigures.
 */
export const useIdsServiceStore = defineStore('services/ids/service', () => {
  /** "running", "stopped", or "disabled". */
  const status = dataSlice<string>({
    loadFailed: msg('services.intrusion_detection.errors.status'),
    async fetch() {
      return StatusResultSchema.parse(await getJson('/ids/service/status')).status
    },
  })

  const apply = applySlice({
    applied: 'services.intrusion_detection.applied',
    id: 'apply:ids',
    run: async () =>
      normalized(
        await postJson('/ids/service/reload_rules', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
      ),
    afterApply: () => status.load(),
  })

  /**
   * Applies the settings and the rules, as a settings form does after a save:
   * what was pending is applied too. Starts or restarts Suricata when enabled.
   */
  async function reconfigure() {
    const settle = apply.checkpoint()
    const response = normalized(
      await postJson('/ids/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT })
    )
    if (response.status === 'ok') settle()
    void status.load()
    return response
  }

  /** Start, stop and restart, next to the page's title. */
  const control = serviceControlSlice({
    status,
    command: (command) =>
      postJson(`/ids/service/${command}`, {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  /**
   * Downloads the enabled rulesets and installs them (upstream's "Download &
   * Update Rules"). It installs the rules as `reload_rules` does, after the same
   * template reload, so what was pending is applied too.
   */
  const updateRules = actionSlice<[]>({
    failed: () => msg('services.intrusion_detection.rulesets.errors.update'),
    done: () => msg('services.intrusion_detection.rulesets.notify.updated'),
    async run() {
      const settle = apply.checkpoint()
      const { status: result } = normalized(
        await postJson('/ids/service/update_rules', {}, undefined, DOWNLOAD)
      )
      if (result !== 'ok') return [text(result)]
      settle()
    },
  })

  return { status, apply, reconfigure, control, updateRules }
})
