import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { optionsOf, SaveResultSchema, selectedOf, type Option } from '@shared/zod/common.dto'
import {
  GatewayGroupItemSchema,
  GatewayGroupSearchSchema,
  type GatewayGroupSearchRow,
  type GroupMemberWire,
} from '@shared/zod/routing/gatewayGroup.dto'
import type { Severity } from '../gatewayStatus'
import { msg, text, type Message } from '@shared/i18n/message'
import { actionSlice, applySlice, editorSlice, listSlice, modelCheck } from '@/store/slices'
import { gatewaysSource } from '../sources'

// Gateway groups (OPNsense\Routing\Api\GroupSettingsController).
//
// Upstream quirks:
// - Tier 1 (`item`) ignores an empty value (GatewayGroupItemField::setValue),
//   so emptying it would silently keep the old members. Saved tiers are
//   therefore numbered from 1 without gaps (their order is what matters), and
//   a group without members is never sent.
//   The firewall's check (model/validate) applies the body the same way, so
//   it passes an existing group whose tiers were all emptied: the form's own
//   check refuses that one case. It refuses a new group without members itself.
// - The model accepts one gateway in several tiers, and IPv4 and IPv6
//   gateways in one group. The editor allows one tier per gateway.

/** Model fields of the five tiers, in tier order. */
const tierKeys = ['item', 'item2', 'item3', 'item4', 'item5'] as const
export const MAX_TIERS = tierKeys.length

export interface GroupMember {
  name: string
  status: Message
  severity: Severity
  loss: string
  delay: string
  stddev: string
}

export interface GatewayGroup {
  id: string
  name: string
  description: string
  triggerLabel: string
  /** The firewall's label; null when the pool has none (shown as "Default"). */
  poolLabel: string | null
  /** Tiers with members, in order. */
  tiers: { tier: number; members: GroupMember[] }[]
}

export interface GatewayGroupForm {
  name: string
  /** Member names per tier; index 0 is tier 1. */
  tiers: string[][]
  trigger: string
  poolopts: string
  descr: string
}

export interface GatewayGroupDetail {
  /** null for a new group. */
  id: string | null
  form: GatewayGroupForm
  options: { gateways: Option[]; trigger: Option[]; poolopts: Option[] }
  /** What saving will change about the stored members. */
  notices: Message[]
  /** Stored members the firewall no longer offers; saving removes them. */
  dropped: string[]
}

const severities: Record<string, Severity> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
}

function toMember(m: GroupMemberWire): GroupMember {
  return {
    name: m.name,
    status: text(m.status_translated),
    severity: severities[m.label] ?? 'secondary',
    loss: m.loss ?? '~',
    delay: m.delay ?? '~',
    stddev: m.stddev ?? '~',
  }
}

function toGroup(row: GatewayGroupSearchRow): GatewayGroup {
  const gateways = Array.isArray(row.gateways) ? {} : (row.gateways ?? {})
  return {
    id: row.uuid,
    name: row.name,
    description: row.descr ?? '',
    triggerLabel: row['%trigger'] ?? row.trigger,
    poolLabel: row['%poolopts'] || row.poolopts || null,
    tiers: Object.entries(gateways)
      .map(([tier, members]) => ({ tier: Number(tier), members: members.map(toMember) }))
      .filter((t) => t.members.length > 0)
      .sort((a, b) => a.tier - b.tier),
  }
}

/**
 * Stored members to editable tiers: each gateway in its first tier only, no
 * gateways the firewall no longer offers, no empty tiers.
 */
function toTiers(stored: string[][], available: Set<string>) {
  const placed = new Map<string, number>()
  const notices = new Map<string, Message>()
  const dropped = new Set<string>()
  const tiers: string[][] = []
  for (const names of stored) {
    const kept: string[] = []
    for (const name of names) {
      if (!available.has(name)) {
        dropped.add(name)
        notices.set(`gone:${name}`, msg('routing.gateway_groups.notices.gone', { name }))
      } else if (placed.has(name)) {
        notices.set(
          `dup:${name}`,
          msg('routing.gateway_groups.notices.duplicate', { name, number: placed.get(name)! })
        )
      } else {
        placed.set(name, tiers.length + 1)
        kept.push(name)
      }
    }
    if (kept.length > 0) tiers.push(kept)
  }
  return {
    tiers: tiers.length > 0 ? tiers : [[]],
    notices: [...notices.values()],
    dropped: [...dropped],
  }
}

/** The form as the model's fields: tiers numbered from 1 without gaps. */
function toWire(form: GatewayGroupForm): Record<string, string> {
  const tiers = form.tiers.filter((t) => t.length > 0)
  const wire: Record<string, string> = {
    name: form.name,
    trigger: form.trigger,
    poolopts: form.poolopts,
    descr: form.descr,
  }
  tierKeys.forEach((key, i) => {
    wire[key] = tiers[i]?.join(',') ?? ''
  })
  return wire
}

const check = modelCheck({ module: 'routing', controller: 'group_settings', path: 'gateway_group' })

export const useGatewayGroupsStore = defineStore('routing/gateway-groups', () => {
  // Saved but not applied: one apply with the gateways.
  const apply = applySlice(gatewaysSource, {
    // The groups show the status of their gateways.
    afterApply: () => (list.attempted ? list.load() : undefined),
  })

  async function search() {
    return GatewayGroupSearchSchema.parse(await getJson('/routing/group_settings/search')).rows
  }

  const list = listSlice<GatewayGroup>({
    loadFailed: msg('routing.gateway_groups.errors.load'),
    async fetch() {
      return (await search()).map(toGroup)
    },
  })

  const editor = editorSlice<GatewayGroupForm, GatewayGroupDetail>({
    apply,
    errors: {
      load: msg('routing.gateway_groups.errors.load_one'),
      save: msg('routing.gateway_groups.errors.save'),
      rejected: msg('routing.gateway_groups.errors.rejected'),
    },
    notify: {
      created: 'routing.gateway_groups.notify.created',
      saved: 'routing.gateway_groups.notify.saved',
    },
    prefix: 'gateway_group',
    async read(id) {
      const [response, rows] = await Promise.all([
        id
          ? getJson('/routing/group_settings/get/{uuid}', { uuid: id })
          : getJson('/routing/group_settings/get'),
        // get/ only reports members it still offers; search has them all.
        id ? search() : Promise.resolve([]),
      ])
      const { gateway_group: item } = GatewayGroupItemSchema.parse(response)
      const options = (key: (typeof tierKeys)[number]) => {
        const value = item[key]
        return Array.isArray(value) ? {} : value
      }
      const gateways = optionsOf(options('item'))
      const row = rows.find((r) => r.uuid === id)
      const stored = tierKeys.map((key) =>
        (row ? (row[key] ?? '') : selectedOf(options(key))).split(',').filter(Boolean)
      )
      const { tiers, notices, dropped } = toTiers(stored, new Set(gateways.map((o) => o.value)))
      return {
        id: id ?? null,
        form: {
          name: item.name,
          tiers,
          trigger: selectedOf(item.trigger),
          poolopts: selectedOf(item.poolopts),
          descr: item.descr,
        },
        options: {
          gateways,
          trigger: optionsOf(item.trigger),
          poolopts: optionsOf(item.poolopts),
        },
        notices,
        dropped,
      }
    },
    // Upstream would keep the stored Tier 1 of a group without members (see above).
    validator: {
      check: (form): Record<string, Message> =>
        form.tiers.some((t) => t.length > 0)
          ? {}
          : { tiers: msg('routing.gateway_groups.errors.no_members') },
      // `Required` in GatewayGroups.xml.
      required: () => ['name', 'trigger'],
      covers: (key) => key === 'tiers',
    },
    verify: (detail, form) => check(detail.id, { gateway_group: toWire(form) }),
    write(detail, form) {
      const gateway_group = toWire(form)
      return detail.id
        ? postJson('/routing/group_settings/set/{uuid}', { gateway_group }, { uuid: detail.id })
        : postJson('/routing/group_settings/add', { gateway_group })
    },
    mapErrors(errors) {
      // The tier fields are one control here.
      const mapped = { ...errors }
      for (const key of tierKeys) {
        if (mapped[key]) mapped.tiers = mapped[key]
        delete mapped[key]
      }
      return mapped
    },
    describe: (form) => form.name,
    async onSaved({ dropped }) {
      await list.load()
      if (dropped.length > 0) {
        return {
          key: 'routing.gateway_groups.notify.saved_removed',
          params: { removed: dropped.join(', ') },
        }
      }
    },
  })

  /** Removes the group of the drawer; the firewall refuses one in use, and says where. */
  const removal = actionSlice<[id: string, name: string]>({
    apply,
    failed: msg('routing.gateway_groups.errors.remove'),
    done: (_, name) => msg('routing.gateway_groups.batch.removed', { count: 1, name }),
    async run(uuids) {
      const { result } = SaveResultSchema.parse(
        await postJson('/routing/group_settings/del/{uuids}', {}, { uuids })
      )
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, apply, editor, removal }
})
