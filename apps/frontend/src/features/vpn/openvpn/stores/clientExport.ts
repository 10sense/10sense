import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { downloadFailure, saveBase64 } from '@/lib/download'
import type { ModelValues } from '@/lib/model/wire'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'
import { actionSlice, dataSlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import {
  ExportAccountsSchema,
  ExportDownloadSchema,
  ExportProvidersSchema,
  ExportTemplatesSchema,
  type ExportProvider,
} from '@shared/zod/vpn/openvpn.dto'
import { exportFields, exportRules, templateOptions } from '../fields'

export interface ExportServer {
  id: string
  name: string
  /** The presets saved for it, or the server's own values. */
  presets: ExportProvider
}

export interface ExportTemplate {
  id: string
  name: string
  /** The presets of `templateOptions` that it takes. */
  options: readonly string[]
}

export interface ExportAccount {
  /** The certificate's refid; '' for an export without a certificate. */
  certref: string
  description: string
  /** The users whose name is the certificate's common name. */
  users: string[]
}

/** The presets that are check boxes. */
const CHECKS = exportFields.filter((field) => field.kind === 'check').map((field) => field.key)

/**
 * The form for a server, from its presets. The export type is the saved one,
 * else the first, as upstream's page selects it: without one, the firewall
 * answers with no file.
 */
export function exportForm(
  server: ExportServer,
  templates: readonly ExportTemplate[]
): ModelValues {
  const { presets } = server
  const saved = templates.some((template) => template.id === presets.template)
  const form: ModelValues = {
    server: server.id,
    template: saved ? presets.template : (templates[0]?.id ?? ''),
    hostname: presets.hostname.split(',').filter(Boolean),
    local_port: presets.local_port,
    p12_password: '',
    p12_password_confirm: '',
    plain_config: presets.plain_config,
  }
  for (const key of CHECKS) form[key] = presets[key as keyof ExportProvider] === '1'
  return form
}

/**
 * The fields that do not apply to `form`: the presets its export type does not
 * take, and the PKCS #12 password while the key stays in the Windows store.
 */
export function inapplicable(form: ModelValues, templates: readonly ExportTemplate[]): string[] {
  const taken = templates.find((template) => template.id === form.template)?.options ?? []
  const hidden = templateOptions.filter((key) => !taken.includes(key))
  const inStore = !hidden.includes('cryptoapi') && form.cryptoapi === true
  if (hidden.includes('p12_password') || inStore) {
    return [
      ...hidden.filter((key) => key !== 'p12_password'),
      'p12_password',
      'p12_password_confirm',
    ]
  }
  return hidden
}

const presetChecks = modelValidator(exportFields, exportRules)

/** Export.xml's checks, and that the password is typed the same twice. */
export const exportValidator: FormValidator<ModelValues> = {
  check(form, skip = []) {
    const messages: Record<string, Message> = presetChecks.check(form, skip)
    if (!skip.includes('p12_password_confirm') && form.p12_password !== form.p12_password_confirm) {
      messages.p12_password_confirm = msg('vpn.openvpn_export.fields.p12_password_confirm.mismatch')
    }
    return messages
  },
  required: (form, skip) => presetChecks.required(form, skip),
  covers: (key) => key === 'p12_password_confirm' || presetChecks.covers(key),
}

/** The form as `openvpn_export`: the presets, and the password where it applies. */
function wireOf(form: ModelValues, templates: readonly ExportTemplate[]) {
  const hidden = inapplicable(form, templates)
  const value = (key: string) => {
    const raw = form[key]
    return typeof raw === 'boolean' ? (raw ? '1' : '0') : [raw ?? ''].flat().join(',')
  }
  const wire: Record<string, string> = {}
  for (const { key } of exportFields) {
    if (key === 'server' || key === 'p12_password_confirm') continue
    if (key === 'p12_password' && hidden.includes(key)) continue
    wire[key] = value(key)
  }
  return wire
}

/** `openvpn_export.<field>` messages by field of the form. */
function fieldMessages(validations: Record<string, string | string[]>): Record<string, string> {
  const messages: Record<string, string> = {}
  for (const [path, message] of Object.entries(validations)) {
    messages[path.replace(/^openvpn_export\./, '')] = [message].flat().join(' ')
  }
  return messages
}

/**
 * OpenVPN's client export (ExportController): a server's connection settings
 * and a certificate of its CA, as a file for a client. Downloading saves the
 * presets for the server when they changed, as upstream does; the PKCS #12
 * password is never saved, nor kept here.
 */
export const useOpenvpnClientExportStore = defineStore('vpn/openvpn/clientExport', () => {
  const sources = dataSlice({
    loadFailed: msg('vpn.openvpn_export.errors.load'),
    async fetch() {
      const [providers, templates] = await Promise.all([
        getJson('/openvpn/export/providers'),
        getJson('/openvpn/export/templates'),
      ])
      return {
        servers: Object.entries(ExportProvidersSchema.parse(providers)).map(
          ([id, presets]): ExportServer => ({ id, name: presets.name, presets })
        ),
        templates: Object.entries(ExportTemplatesSchema.parse(templates)).map(
          ([id, template]): ExportTemplate => ({
            id,
            name: template.name,
            options: template.supportedOptions,
          })
        ),
      }
    },
  })

  const servers = computed(() => sources.data?.servers ?? [])
  const templates = computed(() => sources.data?.templates ?? [])

  const accounts = dataSlice<ExportAccount[], [server: string]>({
    loadFailed: msg('vpn.openvpn_export.errors.accounts'),
    async fetch(server) {
      const answer = ExportAccountsSchema.parse(
        await getJson('/openvpn/export/accounts/{vpnid}', { vpnid: server })
      )
      return Object.entries(answer).map(([certref, account]) => ({ certref, ...account }))
    },
  })

  /** The firewall's messages on the presets of the last download, by field. */
  const validations = ref<Record<string, string>>({})

  /** The presets as the firewall now holds them, after a download saved them. */
  function remember(form: ModelValues) {
    const server = servers.value.find((entry) => entry.id === form.server)
    if (!server) return
    const presets = wireOf(form, templates.value)
    // Never saved by the firewall, nor kept here.
    delete presets.p12_password
    server.presets = { ...server.presets, ...presets }
  }

  const download = actionSlice<[form: ModelValues, account: ExportAccount]>({
    key: (_, account) => account.certref,
    failed: (_, account) =>
      account.certref
        ? msg('vpn.openvpn_export.errors.download_named', { name: account.description })
        : msg('vpn.openvpn_export.errors.download'),
    failure: downloadFailure,
    async run(form, { certref }) {
      validations.value = {}
      const vpnid = String(form.server)
      const body = { openvpn_export: wireOf(form, templates.value) }
      const answer = ExportDownloadSchema.parse(
        certref
          ? await postJson('/openvpn/export/download/{vpnid}/{certref}', body, { vpnid, certref })
          : await postJson('/openvpn/export/download/{vpnid}', body, { vpnid })
      )
      if (answer.result !== 'ok') {
        validations.value = fieldMessages(answer.validations ?? {})
        return []
      }
      remember(form)
      if (!answer.filename) return [msg('vpn.openvpn_export.errors.no_file')]
      saveBase64(answer.content ?? '', answer.filename)
    },
  })

  return { sources, servers, templates, accounts, validations, download }
})
