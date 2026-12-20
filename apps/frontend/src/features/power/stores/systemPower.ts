import { ref } from 'vue'
import { defineStore } from 'pinia'
import { postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { actionSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SystemPowerResultSchema } from '@shared/zod/power/system.dto'

export type PowerAction = 'halt' | 'reboot'

/**
 * Shutting down and restarting (`core/system/halt` and `core/system/reboot`).
 *
 * DANGER: only run `send` after the user has confirmed.
 *
 * Once the firewall agreed, it announces the reboot (`instance:reboot`), and
 * is ready for another once the firewall is back (`instance:up`).
 *
 * Upstream's pages ignore the answer and claim success even when the request
 * failed.
 */
export const useSystemPowerStore = defineStore('power/system', () => {
  /** What the firewall agreed to do, until it is back. */
  const accepted = ref<PowerAction>()
  bus.on('instance:up', () => (accepted.value = undefined))

  const send = actionSlice<[PowerAction]>({
    failed: (action) => msg(action === 'halt' ? 'power.halt.error' : 'power.reboot.error'),
    key: (action) => action,
    async run(action) {
      if (accepted.value) return
      const { status } = SystemPowerResultSchema.parse(await postJson(`/core/system/${action}`))
      if (status !== 'ok') return []
      accepted.value = action
      bus.emit('instance:reboot')
    },
  })

  return { accepted, send }
})
