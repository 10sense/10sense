/**
 * A record's own value at `key`, never an inherited one. Lookup tables keyed
 * by field name are plain objects, and a field may be named like an Object
 * member: Dnsmasq's DHCP ranges have a `constructor`, which `record[key]`
 * would find on the prototype.
 */
export function own<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined
}
