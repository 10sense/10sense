<script setup lang="ts">
import { inject } from 'vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'

/** An action of a static tab: a disabled button, described by the tab's notice. The slot is its label. */
defineSlots<{ default(): unknown }>()

const noticeId = inject(tabNoticeKey, undefined)
</script>

<template>
  <v-btn
    size="small"
    variant="outlined"
    disabled
    :aria-describedby="noticeId"
  >
    <slot />
  </v-btn>
</template>
