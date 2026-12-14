import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import type { Service } from './stores/services'

/** The dot of a service: it runs or not. */
export const serviceStatus = (service: Pick<Service, 'running'>): RowStatus =>
  service.running
    ? { severity: 'success', label: msg('services.status.running') }
    : { severity: 'danger', label: msg('services.status.stopped') }
