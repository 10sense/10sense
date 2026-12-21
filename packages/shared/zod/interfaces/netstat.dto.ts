import { z } from 'zod'

/**
 * A Netstat section (Diagnostics InterfaceController `get_*_statistics`):
 * netstat's libxo answer, or upstream's merge of it, under `statistics`. The
 * spec types none of these: the rest is netstat's, nested as deep as it goes.
 */
export const NetstatSchema = z.looseObject({ statistics: z.unknown() })
