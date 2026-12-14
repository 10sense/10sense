<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useColorMode, useTitle } from '@vueuse/core'
import { useTranslation } from 'i18next-vue'

const route = useRoute()
const { t } = useTranslation()

// Follows the browser's colour scheme preference.
useColorMode({ attribute: 'data-bs-theme' })

useTitle(
  computed(() => {
    const key = route.meta.titleKey
    return key ? t('app.page_title', { page: t(key), app: t('app.name') }) : t('app.name')
  })
)
</script>

<template>
  <RouterView />
</template>
