import { z } from 'zod'

// OPNsense\Core\Api\FirmwareController::statusAction (GET core/firmware/status).
// Captured only for a firewall that has not checked (`status` "none" and
// `product.product_check` null). The answer of a firewall that has checked is
// read from the PHP and check.sh: there is no capture.

/**
 * What the check left in `/tmp/pkg_upgrade.json`, of which only its presence is
 * read. The check script deletes that file when it starts, so a check that did
 * not get to the end leaves none.
 */
export const ProductCheckSchema = z.looseObject({ last_check: z.string().optional() })

/**
 * One package in a list of the check (`new_packages`, `upgrade_packages`, ...).
 * The lists of an upgrade or update carry `current_version` and `new_version`,
 * the others `version`. Read from these, not from `all_packages`, whose `reason`
 * and "N/A" are translated by the firewall.
 */
export const CheckPackageSchema = z.looseObject({
  name: z.string(),
  version: z.string().optional(),
  current_version: z.string().optional(),
  new_version: z.string().optional(),
  repository: z.string().optional(),
  /** Bytes, given for the sets (base, kernel) only: pkg's `download_size` leaves them out. */
  size: z.union([z.string(), z.number()]).optional(),
})
export type CheckPackage = z.infer<typeof CheckPackageSchema>

/** A list of the check. Missing in older answers, and PHP may encode one as `{}`. */
const checkList = z.array(CheckPackageSchema).optional().catch(undefined)

/**
 * `all_packages`: what an update changes, keyed by package name. PHP encodes an
 * empty one as `[]`.
 */
export const PackageChangesSchema = z.record(
  z.string(),
  z.looseObject({ new: z.string().optional() })
)

export const FirmwareStatusSchema = z.object({
  /** `none`, `update`, `upgrade` or `error`: `none` also means that nothing was checked. */
  status: z.string(),
  /** The firewall's sentence for the status, already translated. */
  status_msg: z.string().optional(),
  /** "1" if the update or upgrade reboots the firewall. */
  status_reboot: z.string().optional(),
  /** The product's own package. Its new version is what an update is named by. */
  product_target: z.string().optional(),
  all_packages: z.unknown().optional(),
  /** How the check reached the mirror: `ok`, or why not (`unresolved`, ...). */
  connection: z.string().optional(),
  /** What the check found there: `ok`, or why not (`untrusted`, `forbidden`, ...). */
  repository: z.string().optional(),
  /** pkg's sum of what it downloads, e.g. "239MiB", without the sets. */
  download_size: z.string().optional(),
  /**
   * What the check found, at the top level: the controller answers the check
   * result itself, with `product` and `status` added.
   */
  new_packages: checkList,
  reinstall_packages: checkList,
  upgrade_packages: checkList,
  downgrade_packages: checkList,
  remove_packages: checkList,
  /** The sets (base, kernel) that a major upgrade installs. */
  upgrade_sets: checkList,
  /** The new major release of an `upgrade`, and its instructions as HTML. */
  upgrade_major_version: z.string().optional(),
  upgrade_major_message: z.string().optional(),
  /** Missing when the firewall could not read its product (status `error`). */
  product: z
    .object({
      /**
       * null before the first check. PHP also encodes an empty object as `[]`, and
       * its `== null` treats that as no check, so this is read with `ProductCheckSchema`.
       */
      product_check: z.unknown().optional(),
      /** The product package, e.g. `opnsense`; `-devel` names a development product. */
      product_id: z.string().optional(),
      /** The installed version, with its patch suffix, e.g. `26.7.9_2`. */
      product_version: z.string().optional(),
      /**
       * The newest release of the installed series in the firewall's release list
       * (refreshed daily), or the installed version when it knows none newer.
       */
      product_latest: z.string().optional(),
      /** The repository URL in use: the mirror, the ABI path, maybe `${SUBSCRIPTION}`. */
      product_mirror: z.string().optional(),
      /**
       * A business edition's license file, as the firewall read it; `[]` (PHP's
       * empty map) for the other editions. `valid_to` is shown as it is.
       */
      product_license: z
        .preprocess(
          (value) => (Array.isArray(value) ? {} : value),
          z.looseObject({ valid_to: z.unknown().optional() })
        )
        .optional(),
    })
    .optional(),
})
export type FirmwareStatus = z.infer<typeof FirmwareStatusSchema>
