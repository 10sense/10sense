import { reactive } from 'vue'
import { msg, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import type { DataSlice } from './data'

export type ServiceCommand = 'start' | 'stop' | 'restart'

/** A command that failed, and why. */
export interface ServiceCommandError {
  readonly command: ServiceCommand
  readonly message: Message[]
}

/** What `ServiceControls` draws: a service's state, and its commands. */
export interface ServiceControl {
  /** "running", "stopped", "disabled" or "unknown"; null until loaded. */
  readonly status: string | null
  /** The last read of the status failed: `status` is from before it, if there is one. */
  readonly failed?: boolean
  /** The command that runs, if any. */
  readonly busy: ServiceCommand | null
  /**
   * Why the last command failed, when the control holds that itself: shown at
   * the command's button until the next command starts or it is dismissed.
   */
  readonly error?: ServiceCommandError | null
  /** Drops `error`. */
  dismiss?(): void
  /** Reads the status, when the control loads it itself. */
  load?(): Promise<void>
  run(command: ServiceCommand): Promise<unknown>
}

export interface ServiceControlSlice extends ServiceControl {
  busy: ServiceCommand | null
  error: ServiceCommandError | null
  dismiss(): void
  /** Reads the status. */
  load(): Promise<void>
  /**
   * Runs the command, then reads the status again. The firewall's answer does not
   * say whether the service came up (a start that dies at once is "OK"), so the
   * status after it does: a start or restart that leaves it not running, or a
   * stop that leaves it running, is a failure. A failure is held in `error`,
   * and dropped as the next command starts: it is true until the next try.
   * When the status after it cannot be read, no outcome is reported: it is not known.
   */
  run(command: ServiceCommand): Promise<void>
}

export interface ServiceControlOptions {
  /** The service's status (`<module>/service/status`), which the slice reloads. */
  status: DataSlice<string, []>
  /** Posts `<module>/service/<command>`. */
  command(command: ServiceCommand): Promise<unknown>
}

const failed: Record<ServiceCommand, Message> = {
  start: msg('app.service_control.errors.start'),
  stop: msg('app.service_control.errors.stop'),
  restart: msg('app.service_control.errors.restart'),
}

/**
 * Start, stop and restart of a service (upstream's ApiMutableServiceControllerBase),
 * as legacy pages offer them next to their title.
 */
export function serviceControlSlice(options: ServiceControlOptions): ServiceControlSlice {
  const state = reactive({
    get status(): string | null {
      return options.status.data
    },
    get failed(): boolean {
      return options.status.error !== null
    },
    busy: null as ServiceCommand | null,
    error: null as ServiceCommandError | null,
    dismiss() {
      state.error = null
    },
    load: () => options.status.load(),
    async run(command: ServiceCommand) {
      if (state.busy) return
      state.busy = command
      state.error = null
      let error: Message[] | null = null
      try {
        await options.command(command)
        await options.status.load()
        if (state.failed) return
        const running = options.status.data === 'running'
        if (command === 'stop' ? running : !running) {
          error = [
            command === 'stop'
              ? msg('app.service_control.errors.still_running')
              : msg('app.service_control.errors.not_running'),
          ]
        }
      } catch (caught) {
        error = failure(caught, failed[command])
      } finally {
        state.busy = null
      }
      if (error) state.error = { command, message: error }
    },
  })
  return state
}
