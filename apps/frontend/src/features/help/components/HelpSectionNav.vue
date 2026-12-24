<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { helpPaths } from '../paths'
import { mdiBookOpenVariant, mdiCommentMultiple, mdiPhone, mdiScaleBalance } from '@mdi/js'

const { t } = useTranslation()

// The license is from upstream's Lobby menu, the rest from its Help menu.
const groups = computed<NavGroupDef[]>(() => [
  {
    items: [
      {
        label: t('help.nav.documentation'),
        icon: mdiBookOpenVariant,
        href: 'https://docs.opnsense.org/',
      },
      { label: t('help.nav.forum'), icon: mdiCommentMultiple, href: 'https://forum.opnsense.org/' },
      {
        label: t('help.nav.support'),
        icon: mdiPhone,
        href: 'https://opnsense.org/support-overview/commercial-support/',
      },
    ],
  },
  { items: [{ label: t('help.nav.license'), icon: mdiScaleBalance, to: helpPaths.license }] },
])
</script>

<template>
  <SectionNav :groups="groups" />
</template>
