<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useTitle } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { useTheme } from 'vuetify'
import { useShellStore } from '@/features/app/stores/shellStore'
import ToastQueue from '@/lib/ToastQueue.vue'

const route = useRoute()
const { t } = useTranslation()

// Follows the browser's colour scheme until the top bar's toggle sets one.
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
    <ToastQueue />
  </v-app>
</template>
