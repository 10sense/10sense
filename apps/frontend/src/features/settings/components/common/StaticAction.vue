<script setup lang="ts">
import { inject } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import { tabNoticeKey } from '@/features/app/components/apiNotice'

/** An action of a static tab: a disabled button, described by the tab's notice. The slot is its label. */
defineSlots<{ default(): unknown }>()

const noticeId = inject(tabNoticeKey, undefined)
</script>

<template>
  <BButton
    size="sm"
    variant="outline-secondary"
    disabled
    :aria-describedby="noticeId"
  >
    <slot />
  </BButton>
</template>
