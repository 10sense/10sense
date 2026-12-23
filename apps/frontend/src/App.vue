<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useTitle } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'
import { useTheme } from 'vuetify'
import { useShellStore } from '@/features/app/stores/shellStore'
import { multiMode } from '@/lib/mode'
import ToastQueue from '@/lib/ToastQueue.vue'
import { useInstanceStore } from '@/store/instanceStore'
import { useSessionStore } from '@/store/sessionStore'

const route = useRoute()
const { t } = useTranslation()

// Follows the browser's colour scheme until the top bar's toggle sets one.
const shell = useShellStore()
const theme = useTheme()
watchEffect(() => theme.change(shell.dark ? 'dark' : 'light'))
// The browser's or the installed app's own bar has the top bar's colour (AppShellLayout).
watchEffect(() => {
  const color = theme.global.current.value.colors[shell.colors?.bar ?? 'surface-light']
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', String(color))
})

// The firewall's name comes first, to tell the tabs of several firewalls apart.
const session = useSessionStore()
const instances = multiMode ? useInstanceStore() : null
const host = computed(() => (instances ? instances.current?.name : session.hostname))

useTitle(
  computed(() => {
    const key = route.meta.titleKey
    const title = key ? t('app.page_title', { page: t(key), app: t('app.name') }) : t('app.name')
    return host.value ? t('app.host_title', { host: host.value, title }) : title
  })
)
</script>

<template>
  <v-app>
    <RouterView />
    <ToastQueue />
  </v-app>
</template>
