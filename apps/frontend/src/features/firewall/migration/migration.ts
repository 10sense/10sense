/**
 * What the migration assistant moves, a tab each: the legacy firewall rules
 * (to Rules) and the legacy outbound NAT rules (to Source NAT).
 */
export const migrationKinds = ['rules', 'outbound'] as const
export type MigrationKind = (typeof migrationKinds)[number]
