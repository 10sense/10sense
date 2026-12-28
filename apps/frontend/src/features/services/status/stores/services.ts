import { shallowRef, watch } from 'vue'
import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import {
  actionSlice,
  listSlice,
  type ServiceCommand,
  type ServiceCommandError,
  type ServiceControl,
} from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import { ServiceSearchSchema } from '@shared/zod/services/status.dto'

export interface Service {
  /** The name, with `/<instance>` for one of several. */
  id: string
  name: string
  description: string
  running: boolean
  /** Can be restarted, not stopped (or started). */
  locked: boolean
}

const failed: Record<ServiceCommand, (name: string) => Message> = {
  start: (name) => msg('services.status.errors.start', { name }),
  stop: (name) => msg('services.status.errors.stop', { name }),
  restart: (name) => msg('services.status.errors.restart', { name }),
}

/** The firewall's services and their state (core/service), started and stopped one by one. */
export const useServicesStatusStore = defineStore('services/status/services', () => {
  const list = listSlice<Service>({
    loadFailed: msg('services.status.errors.load'),
    async fetch() {
      const { rows } = ServiceSearchSchema.parse(await postSearch('/core/service/search'))
      return rows
    },
  })

  const isRunning = (id: string) => list.rows.find((row) => row.id === id)?.running ?? false

  /** The last call, and whether its service ran when it ended. */
  const lastCall = shallowRef<{ id: string; command: ServiceCommand; running?: boolean } | null>(
    null
  )

  /**
   * Runs the command, then reads the list again. The firewall answers "ok" to
   * any command, so the state after it tells whether it worked. When the list
   * does not load, that is not known, and nothing is reported.
   */
  const command = actionSlice<[id: string, command: ServiceCommand, name: string]>({
    failed: (_, command, name) => failed[command](name),
    key: (id, command) => `${command}:${id}`,
    async run(id, command) {
      lastCall.value = { id, command }
      try {
        const [name = '', ...instance] = id.split('/')
        await (instance.length > 0
          ? postJson(`/core/service/${command}/{name}/{id}`, {}, { name, id: instance.join('/') })
          : postJson(`/core/service/${command}/{name}`, {}, { name }))
        await list.load()
        if (list.error) return
        const running = isRunning(id)
        if (command === 'stop' && running) return [msg('app.service_control.errors.still_running')]
        if (command !== 'stop' && !running) return [msg('app.service_control.errors.not_running')]
      } finally {
        lastCall.value = { id, command, running: isRunning(id) }
      }
    },
  })

  // An error is true for the state that the command left. It is dropped, not only
  // hidden: it must not come back with that state.
  watch(
    () => {
      const last = lastCall.value
      return command.error !== null && last !== null && isRunning(last.id) !== last.running
    },
    (outdated) => {
      if (outdated) command.clear()
    },
    { flush: 'sync' }
  )

  /** Why the last command failed, if it was for this service. */
  function errorOf(service: Service): ServiceCommandError | null {
    const last = lastCall.value
    if (!command.error || last?.id !== service.id) return null
    return { command: last.command, message: command.error }
  }

  /** A service's buttons (`ServiceControls`), on its row. */
  function controlOf(service: Service): ServiceControl {
    const label = service.description || service.name
    return {
      status: service.running ? 'running' : 'stopped',
      busy:
        (['start', 'stop', 'restart'] as const).find(
          (c) => command.running === `${c}:${service.id}`
        ) ?? null,
      // Read when it is needed: a row that appears drops the old error before it draws.
      get error() {
        return errorOf(service)
      },
      dismiss() {
        if (lastCall.value?.id === service.id) command.clear()
      },
      reporter: lastCall.value?.id === service.id ? command : undefined,
      run: (c) => command.run(service.id, c, label),
    }
  }

  return { list, command, controlOf }
})
