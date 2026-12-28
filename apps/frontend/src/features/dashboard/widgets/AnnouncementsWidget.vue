<script setup lang="ts">
import { formatDateTime } from '@/lib/format'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadAnnouncements } from './data'

/** Announcements.js: the product feed's items, read every hour. */
defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadAnnouncements, 3600)

/** Only a web address is a link: the feed is the firewall's, not ours. */
const isWebLink = (link: string) => /^https?:\/\//i.test(link)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <p
      v-if="data?.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.announcements.empty') }}
    </p>
    <template v-else>
      <article
        v-for="item in data"
        :key="item.id"
        class="mb-3"
      >
        <h3 class="text-title-small text-primary">{{ item.title }}</h3>
        <p class="text-body-small text-medium-emphasis mb-1">
          <a
            v-if="isWebLink(item.link)"
            :href="item.link"
            target="_blank"
            rel="noopener noreferrer"
            >{{ Number.isNaN(item.time) ? item.date : formatDateTime(item.time) }}</a
          >
          <template v-else>{{
            Number.isNaN(item.time) ? item.date : formatDateTime(item.time)
          }}</template>
        </p>
        <p class="text-body-medium text-break mb-0">{{ item.text }}</p>
      </article>
    </template>
  </WidgetFrame>
</template>
