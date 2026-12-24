<script setup lang="ts">
/** A text of the license that links to projects, each by its slot (`[[freebsd]]`). */
defineProps<{ text: string }>()

const projects = {
  opnsense: { href: 'https://opnsense.org/', name: 'OPNsense®' },
  freebsd: { href: 'https://www.freebsd.org/', name: 'FreeBSD' },
  pfsense: { href: 'https://www.pfsense.org/', name: 'pfSense®' },
  m0n0wall: { href: 'https://m0n0.ch/wall/', name: 'm0n0wall®' },
}
</script>

<template>
  <i18next :translation="text">
    <template
      v-for="({ href, name }, project) in projects"
      :key="project"
      #[project]
    >
      <a
        :href="href"
        target="_blank"
        rel="noopener noreferrer"
        >{{ name }}</a
      >
    </template>
  </i18next>
</template>
