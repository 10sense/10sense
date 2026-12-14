<script setup lang="ts">
import { computed } from 'vue'
import { BSpinner } from 'bootstrap-vue-next'
import { useMessage } from '@/lib/useMessage'
import { useReleaseNotesStore } from '../../stores/updates/releaseNotes'

/** The release notes of a version as read so far. The parent asks for them. */
const props = defineProps<{ version: string }>()

const { render } = useMessage()
const notes = useReleaseNotesStore()
const held = computed(() => notes.get(props.version))
</script>

<template>
  <div class="release-notes">
    <p
      v-if="held?.error"
      class="text-danger mb-0"
    >
      {{ render(held.error) }}
    </p>
    <p
      v-else-if="held?.hasNone"
      class="mb-0"
    >
      {{ $t('settings.updates.status.detail.notes.none') }}
    </p>
    <!-- Cleaned in the store: only text, lists and links are left. -->
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div
      v-else-if="held?.html"
      v-html="held.html"
    />
    <p
      v-else
      class="mb-0"
    >
      <BSpinner
        small
        aria-hidden="true"
        class="me-2"
      />{{ $t('common.loading') }}
    </p>
  </div>
</template>

<style scoped>
.release-notes {
  overflow-wrap: anywhere;
}
.release-notes :deep(ul) {
  padding-left: 1.25rem;
}
</style>
