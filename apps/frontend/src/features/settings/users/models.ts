import { bool, defineModel, option, options, text, list } from '@/lib/model/schema'

// The Users page's records as the models store them, each in the order of its dialog.

/**
 * A user: models/OPNsense/Auth/User.xml, forms/dialogUser.xml. `scope`, `uid`
 * and `otp_uri` are shown, never written. `password` reads back empty: the form
 * leaves it out of a save while it is.
 */
export const userModel = defineModel({
  disabled: bool(),
  name: text(),
  password: text(),
  /** An order to the firewall, which does not remember it. */
  scrambled_password: bool(),
  descr: text(),
  email: text(),
  comment: text(),
  landing_page: text(),
  language: option(),
  shell: option(),
  expires: text(),
  group_memberships: options(),
  priv: options(),
  otp_seed: text(),
  /** The saved seed's `otpauth://` address; empty without one. */
  otp_uri: text({ readonly: true }),
  authorizedkeys: text(),
  /** Who defined it: `system` or `user`. */
  scope: text({ readonly: true }),
  uid: text({ readonly: true }),
})

/** A group: models/OPNsense/Auth/Group.xml, forms/dialogGroup.xml. `scope` and `gid` are shown, never written. */
export const groupModel = defineModel({
  name: text(),
  description: text(),
  priv: options(),
  /** User ids. */
  member: options(),
  source_networks: list(),
  /** Who defined it: `system` or `user`. */
  scope: text({ readonly: true }),
  gid: text({ readonly: true }),
})
