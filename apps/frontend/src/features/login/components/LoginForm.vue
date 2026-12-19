<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useLocalStore } from '@/store/localStore'
import { useAuthStore } from '@/features/app/stores/authStore'

const store = useAuthStore()
const { busy, error } = storeToRefs(store)
const localStore = useLocalStore()

const username = ref(localStore.username)
// Deliberately kept in the component, not in a store: it should live no longer than the form.
const password = ref('')
const remember = ref(localStore.username !== '')
const passwordInput = useTemplateRef('passwordInput')

const invalid = computed(() => error.value === 'invalidCredentials')

async function submit() {
  await store.login(username.value, password.value, remember.value)
  if (invalid.value) {
    password.value = ''
    await nextTick()
    passwordInput.value?.focus()
  }
}
</script>

<template>
  <v-form @submit.prevent="submit">
    <v-text-field
      :label="$t('login.fields.username.label')"
      class="mb-3"
      id="username"
      v-model="username"
      name="username"
      autocomplete="username"
      autocapitalize="off"
      spellcheck="false"
      required
      :autofocus="username === ''"
      :aria-invalid="invalid"
      :aria-describedby="invalid ? 'login-error' : undefined"
    />

    <v-text-field
      :label="$t('login.fields.password.label')"
      class="mb-3"
      id="password"
      ref="passwordInput"
      v-model="password"
      name="password"
      type="password"
      autocomplete="current-password"
      required
      :autofocus="username !== ''"
      :aria-invalid="invalid"
      :aria-describedby="invalid ? 'login-error' : undefined"
    />

    <v-checkbox
      v-model="remember"
      class="mb-3"
      :label="$t('login.fields.remember_username.label')"
    />

    <!-- aria-disabled rather than disabled, so the button keeps focus while submitting -->
    <v-btn
      type="submit"
      color="primary"
      variant="flat"
      class="w-100"
      :aria-disabled="busy"
    >
      <v-spinner
        v-if="busy"
        class="me-2"
        aria-hidden="true"
      />
      {{ busy ? $t('login.status.submitting') : $t('login.actions.submit') }}
    </v-btn>
  </v-form>
</template>
