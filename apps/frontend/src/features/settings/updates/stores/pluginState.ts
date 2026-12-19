import type { FirmwarePlugin } from './firmwareInfo'

/**
 * Where a plugin stands, from `installed`, `configured` and `provided` as the
 * legacy page reads them:
 * - `missing`: in the configuration, not installed.
 * - `misconfigured`: installed, not in the configuration.
 * - `orphaned`: installed, but no repository offers it.
 *
 * `offered` is whether any plugin is offered (`isOffered`). Without it `provided`
 * says nothing: the firewall could not read its repository (`pkg update` failed,
 * or no check has run), and every plugin looks orphaned.
 */
export type PluginState = 'available' | 'installed' | 'missing' | 'misconfigured' | 'orphaned'

export function pluginState(
  { installed, configured, provided }: FirmwarePlugin,
  offered: boolean
): PluginState {
  if (installed) {
    if (!configured) return 'misconfigured'
    return provided || !offered ? 'installed' : 'orphaned'
  }
  return configured ? 'missing' : 'available'
}

/**
 * Whether a repository offers at least one plugin. Upstream's test for "an
 * update check has run" (`provided` of some row): without one, the list has only
 * what is installed or configured.
 */
export const isOffered = (plugins: readonly FirmwarePlugin[]) =>
  plugins.some(({ provided }) => provided)

/**
 * Whether installing needs the user's word: the legacy page and the mock ask for
 * every repository but "OPNsense" (SunnyValley's trusted tier included). That
 * includes a plugin of unknown origin: the firewall writes "N/A" (in its own
 * language, so it is not compared) for a configured plugin that its list lacks,
 * and the list is empty whenever `pkg update` failed.
 */
export const isThirdParty = ({ repository }: FirmwarePlugin) => repository !== 'OPNsense'

/**
 * Whether the firewall does not know where a plugin comes from: not installed,
 * and no repository offers it now. The "external vendor" warning would claim
 * more than is known.
 */
export const hasUnknownOrigin = ({ installed, provided }: FirmwarePlugin) => !installed && !provided
