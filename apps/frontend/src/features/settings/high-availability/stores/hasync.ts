import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { optionsOf, selectedListOf, selectedOf, type Option } from '@shared/zod/common.dto'
import { HasyncSchema, type Hasync } from '@shared/zod/settings/high-availability/hasync.dto'
import { getJson, postJson, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { saveOutcome, settingsFormSlice } from '@/store/slices'
import { modelCheck } from '@/store/slices/modelRecord'

/**
 * The fields of the page, named as in the model. A save sends these and no
 * others: the firewall keeps what it is not sent.
 */
export interface HasyncForm {
  /** Interface id; empty when state synchronization is disabled. */
  pfsyncinterface: string
  pfsyncpeerip: string
  disablepreempt: boolean
  disconnectppps: boolean
  pfsyncdefer: boolean
  synchronizetoip: string
  username: string
  /** A new password. Empty leaves the stored one as it is. */
  password: string
  verifypeer: boolean
  /** Ids of the services to synchronize. */
  syncitems: string[]
}

export interface HasyncOptions {
  /** The first one is "Disabled", with an empty value. */
  interfaces: Option[]
  services: Option[]
}

const toForm = (hasync: Hasync): HasyncForm => ({
  // Also empty for an interface that no longer exists: the firewall too treats that as disabled.
  pfsyncinterface: selectedOf(hasync.pfsyncinterface),
  pfsyncpeerip: hasync.pfsyncpeerip,
  disablepreempt: hasync.disablepreempt === '1',
  disconnectppps: hasync.disconnectppps === '1',
  // Empty until first saved: the model has no default for it.
  pfsyncdefer: hasync.pfsyncdefer === '1',
  synchronizetoip: hasync.synchronizetoip,
  username: hasync.username,
  password: '',
  verifypeer: hasync.verifypeer === '1',
  syncitems: selectedListOf(hasync.syncitems),
})

const toFlag = (value: boolean) => (value ? '1' : '0')

/**
 * An empty password is left out: the model field is a plain text field, so the
 * firewall would store the empty value over the password it has.
 */
const toWire = ({ password, ...form }: HasyncForm) => ({
  pfsyncinterface: form.pfsyncinterface,
  pfsyncpeerip: form.pfsyncpeerip,
  disablepreempt: toFlag(form.disablepreempt),
  disconnectppps: toFlag(form.disconnectppps),
  pfsyncdefer: toFlag(form.pfsyncdefer),
  synchronizetoip: form.synchronizetoip,
  username: form.username,
  ...(password !== '' && { password }),
  verifypeer: toFlag(form.verifypeer),
  syncitems: form.syncitems.join(','),
})

const check = modelCheck({ module: 'core', controller: 'hasync', path: 'hasync' })

/** The high availability settings (OPNsense\Core\Api\HasyncController). */
export const useHasyncStore = defineStore('settings/hasync', () => {
  const settings = settingsFormSlice<HasyncForm, HasyncOptions>({
    errors: {
      load: msg('settings.high_availability.configuration.errors.load'),
      save: msg('settings.high_availability.configuration.errors.save'),
      rejected: msg('settings.high_availability.configuration.errors.rejected'),
    },
    saved: 'settings.high_availability.configuration.notify.saved',
    id: 'settings:hasync',
    read: async () => {
      const { hasync } = HasyncSchema.parse(await getJson('/core/hasync/get'))
      return {
        form: toForm(hasync),
        options: {
          interfaces: optionsOf(hasync.pfsyncinterface),
          services: optionsOf(hasync.syncitems),
        },
      }
    },
    write: async (form) =>
      saveOutcome(await postJson('/core/hasync/set', { hasync: toWire(form) }), 'hasync'),
    // Without the password, which the firewall has no rule for, and which is not sent for nothing.
    verify: (form) => check(null, { hasync: toWire({ ...form, password: '' }) }),
    prefix: 'hasync',
    reconfigure: () =>
      postJson('/core/hasync/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })
  return { settings }
})
