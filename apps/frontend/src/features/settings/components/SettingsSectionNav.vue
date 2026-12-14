<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import {
  faBoxArchive,
  faBug,
  faCertificate,
  faClock,
  faClone,
  faDownload,
  faKey,
  faMicrochip,
  faScroll,
  faSliders,
  faTerminal,
  faUsers,
  faWaveSquare,
} from '@fortawesome/free-solid-svg-icons'
import SectionNav from '@/features/app/components/SectionNav.vue'
import type { NavGroupDef } from '@/features/app/nav'
import { settingsPaths } from '../paths'

const { t } = useTranslation()

const groups = computed<NavGroupDef[]>(() => [
  {
    heading: t('settings.nav.headings.system'),
    items: [
      { label: t('settings.nav.pages.general'), icon: faSliders, to: settingsPaths.general },
      { label: t('settings.nav.pages.management'), icon: faTerminal, to: settingsPaths.management },
      { label: t('settings.nav.pages.hardware'), icon: faMicrochip, to: settingsPaths.hardware },
      { label: t('settings.nav.pages.logging'), icon: faScroll, to: settingsPaths.logging },
      {
        label: t('settings.nav.pages.high_availability'),
        icon: faClone,
        to: settingsPaths.highAvailability,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.security'),
    items: [
      { label: t('settings.nav.pages.users'), icon: faUsers, to: settingsPaths.users },
      {
        label: t('settings.nav.pages.authentication'),
        icon: faKey,
        to: settingsPaths.authentication,
      },
      {
        label: t('settings.nav.pages.certificates'),
        icon: faCertificate,
        to: settingsPaths.certificates,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.maintenance'),
    items: [
      { label: t('settings.nav.pages.updates'), icon: faDownload, to: settingsPaths.updates },
      { label: t('settings.nav.pages.backup'), icon: faBoxArchive, to: settingsPaths.backup },
      {
        label: t('settings.nav.pages.scheduled_tasks'),
        icon: faClock,
        to: settingsPaths.scheduledTasks,
      },
    ],
  },
  {
    heading: t('settings.nav.headings.diagnostics'),
    items: [
      { label: t('settings.nav.pages.activity'), icon: faWaveSquare, to: settingsPaths.activity },
      { label: t('settings.nav.pages.crash_reports'), icon: faBug, to: settingsPaths.crashReports },
    ],
  },
])
</script>

<template>
  <SectionNav
    :label="$t('app.sections.settings.label')"
    :groups="groups"
  >
  </SectionNav>
</template>
