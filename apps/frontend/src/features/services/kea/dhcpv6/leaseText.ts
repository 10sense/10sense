import type { ParseKeys } from 'i18next'
import { msg } from '@shared/i18n/message'
import type { RowStatus, Severity } from '@/features/app/components/table/status'
import type { LeaseState } from './stores/leases'

/** The name of a lease's state; Kea's number when it is one this app does not know. */
export const leaseStateKey = (state: LeaseState | null): ParseKeys =>
  (
    ({
      assigned: 'services.kea.dhcpv6.leases.states.assigned',
      declined: 'services.kea.dhcpv6.leases.states.declined',
      expired: 'services.kea.dhcpv6.leases.states.expired',
      released: 'services.kea.dhcpv6.leases.states.released',
      registered: 'services.kea.dhcpv6.leases.states.registered',
      unknown: 'services.kea.dhcpv6.leases.states.unknown',
    }) as const
  )[state ?? 'unknown']

/** "static" for an address a reservation hands out, else "dynamic". */
export const leaseTypeKey = (reserved: boolean): ParseKeys =>
  reserved ? 'services.kea.dhcpv6.leases.types.static' : 'services.kea.dhcpv6.leases.types.dynamic'

const severities: Record<LeaseState, Severity> = {
  assigned: 'success',
  declined: 'danger',
  expired: 'secondary',
  released: 'warning',
  registered: 'secondary',
}

/** A lease's dot: green while it is assigned. */
export const leaseStatus = (state: LeaseState | null): RowStatus => ({
  severity: state ? severities[state] : 'secondary',
  label: msg(leaseStateKey(state)),
})

/** A lease's state as a badge variant. */
export const leaseVariant = (state: LeaseState | null): Severity =>
  state ? severities[state] : 'secondary'
