<script setup lang="ts">
import { settingsPaths } from '@/features/settings/paths'
import ProjectLinks from '../components/ProjectLinks.vue'

/**
 * Upstream's License page (`license.volt`), which has no API. The copyright years
 * are those of `CORE_COPYRIGHT_YEARS` in upstream's `Mk/version.mk`.
 */
const YEARS = '2014-2026'
</script>

<template>
  <v-form-column>
    <h1 class="text-title-large mb-3">{{ $t('help.license.title') }}</h1>
    <p class="mb-3">
      <ProjectLinks :text="$t('help.license.copyright', { years: YEARS })" />
      <br />
      {{ $t('help.license.rights') }}
    </p>
    <p class="mb-3">{{ $t('help.license.conditions.intro') }}</p>
    <ol class="ps-6 mb-3">
      <li>{{ $t('help.license.conditions.source') }}</li>
      <li>{{ $t('help.license.conditions.binary') }}</li>
    </ol>
    <p class="mb-3">{{ $t('help.license.disclaimer') }}</p>
    <p class="mb-3"><ProjectLinks :text="$t('help.license.based_on')" /></p>
    <p class="mb-3"><ProjectLinks :text="$t('help.license.fork_of')" /></p>
    <p class="mb-3">
      <i18next :translation="$t('help.license.packages')">
        <template #list>
          <RouterLink
            :to="settingsPaths.updatesPackages"
            class="text-primary"
            >{{ $t('help.license.packages_link') }}</RouterLink
          >
        </template>
      </i18next>
    </p>
    <p>{{ $t('help.license.thanks') }}</p>
  </v-form-column>
</template>
