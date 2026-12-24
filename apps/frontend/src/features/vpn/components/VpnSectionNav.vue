<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { vpnPaths } from '../paths'
import { mdiArrowLeftRight, mdiDatabase, mdiFormatListChecks, mdiKey, mdiLock } from '@mdi/js'

const { t } = useTranslation()

// Live status has one home, the Status page.
const groups = computed<NavGroupDef[]>(() => [
  { items: [{ label: t('vpn.nav.status'), icon: mdiFormatListChecks, to: vpnPaths.status }] },
  {
    heading: t('vpn.nav.protocols'),
    items: [
      { label: t('vpn.nav.wireguard'), icon: mdiArrowLeftRight, to: vpnPaths.wireguard },
      { label: t('vpn.nav.openvpn'), icon: mdiKey, to: vpnPaths.openvpn },
      { label: t('vpn.nav.ipsec'), icon: mdiLock, to: vpnPaths.ipsec },
    ],
  },
  {
    heading: t('vpn.nav.diagnostics'),
    items: [
      { label: t('vpn.nav.ipsec_databases'), icon: mdiDatabase, to: vpnPaths.ipsecDatabases },
    ],
  },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
