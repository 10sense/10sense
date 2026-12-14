// Address and name checks, as PHP's filter_var does them upstream
// (FILTER_VALIDATE_IP, FILTER_VALIDATE_DOMAIN).

export function isIpv4(value: string): boolean {
  const parts = value.split('.')
  return (
    parts.length === 4 &&
    parts.every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)
  )
}

export function isIpv6(value: string): boolean {
  if (!/^[0-9a-f:.]+$/i.test(value) || value.split('::').length > 2) return false
  // An embedded IPv4 address counts as two groups.
  let groups = value
  let count = 0
  const lastColon = value.lastIndexOf(':')
  if (value.slice(lastColon + 1).includes('.')) {
    if (!isIpv4(value.slice(lastColon + 1))) return false
    groups = value.slice(0, lastColon + 1) + '0'
    count = 1
  }
  const [head = '', tail] = groups.split('::')
  const parts = (text: string) => (text === '' ? [] : text.split(':'))
  const all = [...parts(head), ...(tail === undefined ? [] : parts(tail))]
  if (!all.every((part) => /^[0-9a-f]{1,4}$/i.test(part))) return false
  count += all.length
  return tail === undefined ? count === 8 : count < 8
}

export type AddressFamily = 'ipv4' | 'ipv6' | null

export const isIp = (value: string, family: AddressFamily = null): boolean =>
  (family !== 'ipv6' && isIpv4(value)) || (family !== 'ipv4' && isIpv6(value))

/**
 * FILTER_VALIDATE_DOMAIN: at most 253 characters in labels of 1 to 63; with
 * `hostname`, labels of letters, digits and inner hyphens only.
 */
export function isDomain(value: string, hostname: boolean): boolean {
  const name = value.endsWith('.') ? value.slice(0, -1) : value
  if (name === '' || name.length > 253) return false
  return name
    .split('.')
    .every(
      (label) =>
        label.length >= 1 &&
        label.length <= 63 &&
        (!hostname || /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label))
    )
}
