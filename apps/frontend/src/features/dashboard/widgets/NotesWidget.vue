<script setup lang="ts">
import { computed } from 'vue'
import { Marked } from 'marked'
import { MARKDOWN_TAGS, safeHtml } from '@/lib/safeHtml'
import SafeHtml from '@/features/app/components/SafeHtml.vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import type { WidgetProps } from './tile'
import { readOption } from './options'
import { notesOptions } from './schemas'

/**
 * Notes.js: the instance's note. Upstream shows it as plain text; here it is
 * markdown, with a line break where the note has one, so a note written
 * upstream reads the same. Anyone with access to the dashboard may write one,
 * so the HTML is cleaned before it is shown. HTML in a note is text, as
 * upstream shows it: `ssh admin@<host>` keeps its placeholder.
 */
const props = defineProps<WidgetProps>()

// No HTML tokens: `undefined` leaves the text to the next rule, which escapes it.
const markdown = new Marked({
  breaks: true,
  tokenizer: { html: () => undefined, tag: () => undefined },
})

const note = computed(() => String(readOption(notesOptions.note, props.config.note)))
const html = computed(() => safeHtml(markdown.parse(note.value, { async: false }), MARKDOWN_TAGS))
</script>

<template>
  <WidgetFrame>
    <SafeHtml
      v-if="note.trim()"
      :html="html"
    />
    <p
      v-else
      class="text-medium-emphasis mb-0"
    >
      {{ $t('dashboard.notes.empty') }}
    </p>
  </WidgetFrame>
</template>
