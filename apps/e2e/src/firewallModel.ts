import type { Exchange } from './recording'

/** `booting` answers, and says so in its system status. */
export type Phase = 'up' | 'down' | 'booting'

/** What the banner says while it boots. */
export const BOOTING_SAYS =
  'The system is currently booting. Not all services have been started yet.'

/** Upstream's banner while `/var/run/booting` is locked (SystemBootingStatus.php). */
const BOOTING = {
  systembooting: {
    title: 'System Booting',
    message: BOOTING_SAYS,
    status: 'WARNING',
    persistent: true,
    isBanner: true,
  },
}

/** A service's command. Its answer does not say whether the service came up. */
export const COMMAND = /\/service\/(start|stop|restart)(?:\/|$)/

/**
 * The state of the firewall that the replay plays, where the recorded answers
 * alone would never change.
 */
export class FirewallModel {
  phase: Phase = 'up'
  /** The user has no privilege for the system status, or its answer is no status. */
  status: 'readable' | 'denied' | 'unreadable' = 'readable'
  /**
   * Whether the services run, in place of what was recorded. A command that is
   * accepted changes it; when `dead`, it does not do what it was asked: nothing
   * comes up, and nothing stops.
   */
  service: { running: boolean; dead: boolean } | null = null

  /** A write to `path` was accepted. */
  wrote(path: string) {
    const command = COMMAND.exec(path)?.[1]
    if (command && this.service) this.service.running = this.service.dead === (command === 'stop')
  }

  /** The answer in the state it is in; undefined when the recorded one holds. */
  answer(path: string, { body }: Exchange): { status?: number; body: string } | undefined {
    if (path === '/api/core/system/status') {
      if (this.status === 'denied') return { status: 403, body: '{}' }
      if (this.status === 'unreadable') return { body: '"fuzz"' }
      if (this.phase === 'booting')
        return { body: JSON.stringify({ ...JSON.parse(body), subsystems: BOOTING }) }
    }
    if (!this.service) return undefined
    const { running } = this.service
    if (/\/service\/status$/.test(path))
      return {
        body: JSON.stringify({ ...JSON.parse(body), status: running ? 'running' : 'stopped' }),
      }
    if (path === '/api/core/service/search') {
      const list = JSON.parse(body) as { rows: object[] }
      const rows = list.rows.map((row) => ({ ...row, running: running ? 1 : 0 }))
      return { body: JSON.stringify({ ...list, rows }) }
    }
    return undefined
  }
}
