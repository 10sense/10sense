<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import { useAccess } from '@/features/app/composables/useAccess'
import type { NavGroupDef } from '@/features/app/nav'
import { useMigrationStore } from '../migration/stores/migration'
import { firewallPaths } from '../paths'
import {
  mdiCalendarClock,
  mdiChartBox,
  mdiCheck,
  mdiCog,
  mdiCogs,
  mdiEye,
  mdiFilter,
  mdiFormatListBulleted,
  mdiLanConnect,
  mdiSitemap,
  mdiSwapHorizontal,
  mdiSwapVertical,
  mdiTableSearch,
  mdiTagMultiple,
} from '@mdi/js'

const { t } = useTranslation()
const migration = useMigrationStore()
const { opens } = useAccess()

// Upstream shows the Migration assistant only while legacy rules are left: the
// counts load with the section. One that fails leaves the item out.
onMounted(() => {
  if (opens(firewallPaths.migration)) void migration.loadCounts()
})

// Upstream's Firewall menu, in its order (by `order`, then name). Items
// without `to` are not built yet and render disabled.
const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      ...(migration.pending.length > 0
        ? [{ label: t('firewall.nav.migration'), icon: mdiCogs, to: firewallPaths.migration }]
        : []),
      { label: t('firewall.nav.aliases'), icon: mdiFormatListBulleted, to: firewallPaths.aliases },
      { label: t('firewall.nav.categories'), icon: mdiTagMultiple, to: firewallPaths.categories },
      { label: t('firewall.nav.groups'), icon: mdiSitemap, to: firewallPaths.groups },
      { label: t('firewall.nav.nat'), icon: mdiSwapHorizontal, to: firewallPaths.nat },
      { label: t('firewall.nav.rules'), icon: mdiCheck, to: firewallPaths.rules },
      { label: t('firewall.nav.shaper'), icon: mdiFilter, to: firewallPaths.shaper },
      { label: t('firewall.nav.settings'), icon: mdiCog, to: firewallPaths.settings },
      { label: t('firewall.nav.schedules'), icon: mdiCalendarClock, to: firewallPaths.schedules },
      { label: t('firewall.nav.log_files'), icon: mdiEye, to: firewallPaths.logFiles },
    ],
  },
  {
    heading: t('firewall.nav.diagnostics'),
    items: [
      {
        label: t('firewall.nav.diagnostics_aliases'),
        icon: mdiTableSearch,
        to: firewallPaths.diagnosticsAliases,
      },
      {
        label: t('firewall.nav.states'),
        icon: mdiSwapVertical,
        to: firewallPaths.diagnosticsStates,
      },
      {
        label: t('firewall.nav.sessions'),
        icon: mdiLanConnect,
        to: firewallPaths.diagnosticsSessions,
      },
      {
        label: t('firewall.nav.statistics'),
        icon: mdiChartBox,
        to: firewallPaths.diagnosticsStatistics,
      },
    ],
  },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
