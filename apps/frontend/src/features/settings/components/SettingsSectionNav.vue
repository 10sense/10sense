<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { settingsPaths } from '../paths'
import {
  mdiAccountMultiple,
  mdiArchive,
  mdiBug,
  mdiCertificate,
  mdiChip,
  mdiClockOutline,
  mdiConsole,
  mdiContentDuplicate,
  mdiDownload,
  mdiKey,
  mdiScriptText,
  mdiSquareWave,
  mdiTuneVariant,
} from '@mdi/js'

const { t } = useTranslation()

const groups = computed<NavGroupDef[]>(() => [
  {
    heading: t('settings.nav.headings.system'),
    items: [
      { label: t('settings.nav.pages.general'), icon: mdiTuneVariant, to: settingsPaths.general },
      { label: t('settings.nav.pages.management'), icon: mdiConsole, to: settingsPaths.management },
      { label: t('settings.nav.pages.hardware'), icon: mdiChip, to: settingsPaths.hardware },
      { label: t('settings.nav.pages.logging'), icon: mdiScriptText, to: settingsPaths.logging },
      {
        label: t('settings.nav.pages.high_availability'),
        icon: mdiContentDuplicate,
        to: settingsPaths.highAvailability,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.security'),
    items: [
      { label: t('settings.nav.pages.users'), icon: mdiAccountMultiple, to: settingsPaths.users },
      {
        label: t('settings.nav.pages.authentication'),
        icon: mdiKey,
        to: settingsPaths.authentication,
      },
      {
        label: t('settings.nav.pages.certificates'),
        icon: mdiCertificate,
        to: settingsPaths.certificates,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.maintenance'),
    items: [
      { label: t('settings.nav.pages.updates'), icon: mdiDownload, to: settingsPaths.updates },
      { label: t('settings.nav.pages.backup'), icon: mdiArchive, to: settingsPaths.backup },
      {
        label: t('settings.nav.pages.scheduled_tasks'),
        icon: mdiClockOutline,
        to: settingsPaths.scheduledTasks,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.diagnostics'),
    items: [
      { label: t('settings.nav.pages.activity'), icon: mdiSquareWave, to: settingsPaths.activity },
      {
        label: t('settings.nav.pages.crash_reports'),
        icon: mdiBug,
        to: settingsPaths.crashReports,
      },
    ],
  },
])
</script>

<template>
  <SectionNav :groups="groups"> </SectionNav>
</template>
