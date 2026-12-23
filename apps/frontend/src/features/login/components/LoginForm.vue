<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { ParseKeys } from 'i18next'
import { storeToRefs } from 'pinia'
import { useDefaults, type SubmitEventPromise } from 'vuetify'
import { useLocalStore } from '@/store/localStore'
import { useAuthStore, type AuthError } from '@/features/app/stores/authStore'

defineProps<{
  /** Fades the card: the view also waits for the session check. */
  loading?: boolean
}>()

// Its fields are comfortable and without messages (plugins/vuetify.ts).
useDefaults()

const errorKeys = {
  invalidCredentials: 'login.errors.invalid_credentials',
  csrf: 'login.errors.csrf',
  rejected: 'login.errors.rejected',
  unavailable: 'login.errors.unavailable',
  expired: 'login.errors.expired',
} as const satisfies Record<AuthError, ParseKeys>

const store = useAuthStore()
const { busy, leaving, error, errorDetail } = storeToRefs(store)
const localStore = useLocalStore()

const username = ref(localStore.username)
// Deliberately kept in the component, not in a store: it should live no longer than the form.
const password = ref('')
const remember = ref(localStore.username !== '')
const passwordInput = useTemplateRef('passwordInput')

const invalid = computed(() => error.value === 'invalidCredentials')

// No message: the field only turns red.
const required = [(value: string) => !!value]

async function submit(event: SubmitEventPromise) {
  // Vuetify's forms switch the browser's own checks off (`novalidate`).
  if (!(await event).valid) return
  await store.login(username.value, password.value, remember.value)
  if (invalid.value) {
    password.value = ''
    await nextTick()
    // Emptied here, not by the user: not marked as missing next to the refusal.
    await passwordInput.value?.resetValidation()
    passwordInput.value?.focus()
  }
}
</script>

<template>
  <v-card
    :class="{ reloading: loading }"
    :aria-busy="loading"
    :inert="leaving"
  >
    <v-alert
      id="login-error"
      :model-value="!!error"
      color="error"
      class="mb-3"
    >
      {{ error ? $t(errorKeys[error], { detail: errorDetail }) : '' }}
    </v-alert>
    <v-card-item>
      <v-card-title
        class="text-title-large text-center mb-5 mt-3"
        tag="h1"
      >
        {{ $t('login.title') }}
      </v-card-title>
      <v-card-text>
        <v-form @submit.prevent="submit">
          <v-text-field
            :label="$t('login.fields.username.label')"
            class="mb-5"
            id="username"
            v-model="username"
            name="username"
            autocomplete="username"
            autocapitalize="off"
            spellcheck="false"
            required
            :rules="required"
            :autofocus="username === ''"
            :aria-invalid="invalid"
            :aria-describedby="invalid ? 'login-error' : undefined"
          />

          <v-text-field
            :label="$t('login.fields.password.label')"
            class="mb-5"
            id="password"
            ref="passwordInput"
            v-model="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            :rules="required"
            :autofocus="username !== ''"
            :aria-invalid="invalid"
            :aria-describedby="invalid ? 'login-error' : undefined"
          />

          <v-checkbox
            v-model="remember"
            class="mb-3"
            :label="$t('login.fields.remember_username.label')"
          />
          <v-card-actions>
            <!-- While submitting only aria-disabled, so the button keeps focus -->
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              class="w-100"
              :aria-disabled="busy"
              :loading="busy"
            >
              {{ $t('login.actions.submit') }}
            </v-btn>
          </v-card-actions>
        </v-form>
      </v-card-text>
    </v-card-item>
  </v-card>
</template>
