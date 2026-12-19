import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { bus, once } from '@/lib/bus'
import { reloadTo } from '@/lib/reload'
import { actionSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SystemPowerResultSchema } from '@shared/zod/power/system.dto'

export type PowerAction = 'halt' | 'reboot'

/**
 * Shutting down and restarting (`core/system/halt` and `core/system/reboot`).
 *
 * DANGER: only run `send` after the user has confirmed.
 *
 * Once the firewall agreed, the app loads afresh as soon as it is back
 * (`instance:up`): after a restart, or once somebody powers it on after a shutdown.
 *
 * Upstream's pages ignore the answer and claim success even when the request
 * failed.
 */
export const useSystemPowerStore = defineStore('power/system', () => {
  /** What the firewall agreed to do. It is going down, so this is never reset. */
  const accepted = ref<PowerAction>()

  const send = actionSlice<[PowerAction]>({
    failed: (action) => msg(action === 'halt' ? 'power.halt.error' : 'power.reboot.error'),
    key: (action) => action,
    async run(action) {
      if (accepted.value) return
      const { status } = SystemPowerResultSchema.parse(await postJson(`/core/system/${action}`))
      if (status !== 'ok') return []
      accepted.value = action
      void once('instance:up').then(() => reloadTo('/'))
      bus.emit('instance:reboot')
    },
  })

  return { accepted, send }
})
