<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useColorMode, useTitle } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { useTheme } from 'vuetify'
import { useShellStore } from '@/features/app/stores/shellStore'

const route = useRoute()
const { t } = useTranslation()

// Follows the browser's colour scheme preference.
useColorMode({ attribute: 'data-bs-theme' })
// Vuetify's theme follows the same setting.
const shell = useShellStore()
const theme = useTheme()
watchEffect(() => theme.change(shell.dark ? 'dark' : 'light'))

useTitle(
  computed(() => {
    const key = route.meta.titleKey
    return key ? t('app.page_title', { page: t(key), app: t('app.name') }) : t('app.name')
  })
)
</script>

<template>
  <v-app>
    <RouterView />
  </v-app>
</template>
