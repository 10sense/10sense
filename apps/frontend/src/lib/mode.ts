/**
 * Whether this build manages several firewalls through the multi-admin backend
 * (`VITE_10SENSE_MODE=multi`) or the one it is served for. Fixed at build time.
 */
export const multiMode = import.meta.env.VITE_10SENSE_MODE === 'multi'

/**
 * Whether this build is served by the firewall itself (`VITE_10SENSE_MODE=plugin`,
 * set by `build:plugin`), where the API is reached through the login session
 * instead of an API key. Fixed at build time.
 */
export const pluginMode = import.meta.env.VITE_10SENSE_MODE === 'plugin'
