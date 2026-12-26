<script setup lang="ts">
import { computed } from 'vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import { saysDenied } from '@/lib/apiErrors'
import { useReleaseNotesStore } from '../stores/releaseNotes'

/** The release notes of a version as read so far. The parent asks for them. */
const props = defineProps<{ version: string }>()

const notes = useReleaseNotesStore()
const held = computed(() => notes.get(props.version))

useLoadFailure(
  () => held.value?.error,
  () => notes.load(props.version)
)
</script>

<template>
  <div class="release-notes text-break">
    <DeniedNotice
      v-if="saysDenied(held?.error)"
      :error="held?.error"
    />
    <!-- Any other failure to load is a toast. -->
    <template v-else-if="held?.error" />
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
      <v-spinner
        aria-hidden="true"
        class="me-2"
      />{{ $t('common.loading') }}
    </p>
  </div>
</template>

<style scoped>
/* CSS kept: the notes are the firewall's HTML, with no classes of ours. A
   list's indent, which the reset takes away. */
.release-notes :deep(ul) {
  padding-left: 1.25rem;
}
</style>
