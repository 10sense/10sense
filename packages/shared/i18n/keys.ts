/**
 * Maps an upstream model field name to a catalog key segment
 * (`^[a-z][a-z0-9_]*$`): `auth-gen-token` -> `auth_gen_token`,
 * `privateKey` -> `private_key`, `Key` -> `key`. Acronym runs stay together:
 * `DNSServer` -> `dns_server`.
 * Used by components and tests alike, so both derive the same key.
 */
export function keySegment(name: string): string {
  return name
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
}

export const keySegmentPattern = /^[a-z][a-z0-9_]*$/
