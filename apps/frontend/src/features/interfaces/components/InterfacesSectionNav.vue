<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { interfacesPaths } from '../paths'
import {
  mdiAccountMultiple,
  mdiBinoculars,
  mdiCardAccountDetails,
  mdiCog,
  mdiCubeOutline,
  mdiEthernet,
  mdiFormatAlignLeft,
  mdiGraphOutline,
  mdiLan,
  mdiPhoneInTalk,
  mdiStethoscope,
  mdiWifi,
} from '@mdi/js'

const { t } = useTranslation()

const groups = computed<NavGroupDef[]>(() => [
  {
    heading: t('interfaces.nav.network'),
    items: [
      { label: t('interfaces.nav.interfaces'), icon: mdiLan, to: interfacesPaths.interfaces },
      {
        label: t('interfaces.nav.virtual_ips'),
        icon: mdiCardAccountDetails,
        to: interfacesPaths.vips,
      },
      { label: t('interfaces.nav.hostwatch'), icon: mdiBinoculars, to: interfacesPaths.hostwatch },
      {
        label: t('interfaces.nav.neighbors'),
        icon: mdiAccountMultiple,
        to: interfacesPaths.neighbors,
      },
    ],
  },
  {
    heading: t('interfaces.nav.devices'),
    items: [
      {
        label: t('interfaces.nav.virtual_devices'),
        icon: mdiCubeOutline,
        to: interfacesPaths.virtualDevices,
      },
      { label: t('interfaces.nav.tunnels'), icon: mdiGraphOutline, to: interfacesPaths.tunnels },
      {
        label: t('interfaces.nav.point_to_point'),
        icon: mdiPhoneInTalk,
        to: interfacesPaths.pointToPoint,
      },
      { label: t('interfaces.nav.wireless'), icon: mdiWifi, to: interfacesPaths.wireless },
    ],
  },
  {
    heading: t('interfaces.nav.diagnostics'),
    items: [
      { label: t('interfaces.nav.tests'), icon: mdiStethoscope, to: interfacesPaths.tests },
      {
        label: t('interfaces.nav.packet_capture'),
        icon: mdiEthernet,
        to: interfacesPaths.packetCapture,
      },
      { label: t('interfaces.nav.netstat'), icon: mdiFormatAlignLeft, to: interfacesPaths.netstat },
    ],
  },
  { items: [{ label: t('interfaces.nav.settings'), icon: mdiCog, to: interfacesPaths.settings }] },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
