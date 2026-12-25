import { z } from 'zod'

// Interface assignments (OPNsense\Interfaces\Api\AssignmentController). A
// record's `get_item` is read field by field with `readModel` (lib/model/wire),
// so only the search rows and the pending check are described here. The
// record's id is the interface's identifier, e.g. `lan` or `opt1`.

const text = z.string().catch('')

/** search_item: one row per assigned interface. */
export const AssignmentSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      identifier: text,
      descr: text,
      /** The description, else the identifier in capitals. */
      '%descr': text.optional(),
      if: text,
      enable: text,
      /** "update" or "relink" while a saved change waits for reconfigure; else empty. */
      pending_action: text,
    })
  ),
})

/** pending: "pending" while saved changes wait for reconfigure, else "ok". */
export const PendingSchema = z.looseObject({ status: text })
