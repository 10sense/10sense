import { z } from 'zod'

// The migration assistant's answers (Firewall MigrationController). The spec
// types none of them: the shapes are the firewall's.

/** `count_rules`, `count_outbound`: how many legacy rules are left. */
export const MigrationCountSchema = z.looseObject({ status: z.string(), count: z.number() })

/** `flush`, `flush_outbound`: "ok" once the legacy rules are removed. */
export const MigrationFlushSchema = z.looseObject({ status: z.string() })
