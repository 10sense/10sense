<script setup lang="ts">
import { mdiCancel, mdiCheck, mdiHelp } from '@mdi/js'
import { useTranslation } from 'i18next-vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { severityColor } from '@/features/app/components/table/status'
import type { AddressContextName } from '@/features/app/addressContext'
import type { BlocklistTest } from '../stores/tester'

/**
 * The tester's answer, one entry per domain: what the blocklists do with it
 * (the action, upstream's word), and for a domain they match, which list and
 * what a query for it gets.
 */
defineProps<{ rows: BlocklistTest[]; loading?: boolean }>()
const { t } = useTranslation()

const ICONS = { danger: mdiCancel, success: mdiCheck, secondary: mdiHelp }

/** Upstream's action names, which it does not translate. */
function actionVariant(row: BlocklistTest) {
  if (row.action === 'Block' || row.action === 'Drop') return 'danger'
  return row.action === 'Pass' ? 'success' : 'secondary'
}

/** A detail: text, or addresses. */
interface Fact {
  label: string
  value?: string
  addresses?: string[]
  context?: AddressContextName
}

/** The details that are there, labelled; a domain that passes has none. */
function facts(row: BlocklistTest): Fact[] {
  return [
    {
      label: t('services.unbound.tester.columns.status'),
      value: row.status === 'OK' ? '' : row.status,
    },
    {
      label: t('services.unbound.tester.columns.source_nets'),
      addresses: row.sourceNets,
      context: 'where-used' as const,
    },
    {
      label: t('services.unbound.tester.columns.address'),
      addresses: row.address ? [row.address] : [],
    },
    { label: t('services.unbound.tester.columns.rcode'), value: row.rcode },
  ].filter((fact) => fact.value || fact.addresses?.length)
}
</script>

<template>
  <v-list bg-color="transparent">
    <v-list-subheader>{{ $t('services.unbound.tester.caption') }}</v-list-subheader>
    <!-- While a test runs: an entry's shape for each domain answered last, or one. -->
    <template v-if="loading">
      <v-skeleton-loader
        v-for="n in rows.length || 1"
        :key="n"
        type="list-item-avatar-two-line"
        color="transparent"
      />
    </template>
    <template v-else>
      <v-list-item
        v-for="row in rows"
        :key="row.domain"
      >
        <v-row
          no-gutters
          align="center"
          class="py-1"
        >
          <!-- The action: its icon, its word under it; a column of one width, so the domains line up. -->
          <v-col
            cols="2"
            class="pa-0 d-flex flex-column align-center ga-1"
          >
            <v-avatar
              :color="severityColor(actionVariant(row)) ?? 'grey'"
              size="small"
            >
              <v-icon
                :icon="ICONS[actionVariant(row)]"
                aria-hidden="true"
              />
            </v-avatar>
            <span class="text-label-small">{{ row.action || '–' }}</span>
          </v-col>
          <v-col class="d-flex flex-column ga-1 text-break">
            <div class="text-body-large">{{ row.domain }}</div>
            <!-- What the list says the domain is, then the list that matched. -->
            <div
              v-if="row.blocklist || row.description"
              class="d-flex flex-wrap align-center ga-1 text-body-medium"
            >
              <span v-if="row.description"
                >{{ row.description }}{{ row.blocklist ? ':' : '' }}</span
              >
              <v-chip
                v-if="row.blocklist"
                size="small"
              >
                {{ row.blocklist }}
              </v-chip>
            </div>
            <dl
              v-if="facts(row).length > 0"
              class="d-flex flex-wrap gc-4 text-body-small text-medium-emphasis my-0"
            >
              <div
                v-for="fact in facts(row)"
                :key="fact.label"
                class="d-flex flex-wrap ga-1"
              >
                <dt>{{ fact.label }}:</dt>
                <dd class="mb-0 d-flex flex-wrap gc-4">
                  <IpAddressLabel
                    v-for="address in fact.addresses"
                    :key="address"
                    :address="address"
                    :context="{ name: fact.context ?? 'address' }"
                  />
                  <template v-if="fact.value">{{ fact.value }}</template>
                </dd>
              </div>
            </dl>
          </v-col>
        </v-row>
        <v-divider></v-divider>
      </v-list-item>
    </template>
  </v-list>
</template>
