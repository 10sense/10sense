// Not `crypto.subtle`, which has no MD5.
import { md5 } from '@noble/hashes/legacy.js'
import { bytesToHex } from '@noble/hashes/utils.js'

// The keys of an authorized_keys text, one per line.

export interface SshKey {
  /** E.g. `ssh-ed25519`. */
  type: string
  /** Usually `user@host`; empty when the key has none. */
  comment: string
  /** The MD5 digest as colon-separated hex, as `ssh-keygen -l -E md5` shows it. */
  fingerprint: string
  /** The key itself in base64, without options and comment. */
  blob: string
}

export interface SshKeyLine {
  /** The line as it is stored. */
  text: string
  /** Undefined for a line that holds no public key. */
  key?: SshKey
}

/** Options may come before the type. */
const pattern = /(?:^|\s)((?:ssh|ecdsa|sk)-[\w@.-]+)\s+([A-Za-z0-9+/]+={0,2})(?:\s+(.*))?$/

/** The bytes of a key, or undefined when they are not a key of this type. */
function decode(type: string, base64: string): Uint8Array | undefined {
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  } catch {
    return undefined
  }
  // The wire format starts with the type again, after its length (RFC 4253).
  if (bytes.length < 4) return undefined
  const length = new DataView(bytes.buffer).getUint32(0)
  const named = String.fromCharCode(...bytes.subarray(4, 4 + length))
  return named === type && bytes.length > 4 + length ? bytes : undefined
}

export function parseSshKey(line: string): SshKey | undefined {
  const trimmed = line.trim()
  if (trimmed.startsWith('#')) return undefined
  const match = pattern.exec(trimmed)
  if (!match) return undefined
  const [, type, blob, comment = ''] = match
  const bytes = decode(type!, blob!)
  if (!bytes) return undefined
  return {
    type: type!,
    blob: blob!,
    comment: comment.trim(),
    fingerprint: bytesToHex(md5(bytes)).match(/../g)!.join(':'),
  }
}

/** The lines of the text, blank ones and `#` comments included. */
export function readSshKeys(text: string): SshKeyLine[] {
  if (!text) return []
  return text.split(/\r?\n/).map((line) => ({ text: line, key: parseSshKey(line) }))
}

/** Whether a line is listed: anything but a blank line or a `#` comment. */
export const isListed = ({ text }: SshKeyLine) => !/^\s*(#|$)/.test(text)
