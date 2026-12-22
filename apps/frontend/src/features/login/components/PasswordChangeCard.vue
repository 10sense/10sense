<script setup lang="ts">
import { ref, useId } from 'vue'
import { mdiLogout } from '@mdi/js'
import { usePasswordStore } from '../stores/password'
import PasswordForm from './PasswordForm.vue'

/** The password change required at login, in the place of the login form. */
defineProps<{
  /** Fades the card, e.g. while the session is checked. */
  loading?: boolean
}>()
const emit = defineEmits<{ saved: []; logout: [] }>()

const store = usePasswordStore()
const formId = useId()
const valid = ref(false)
</script>

<template>
  <v-card
    :class="{ reloading: loading }"
    :aria-busy="loading"
  >
    <v-card-item>
      <v-card-title
        tag="h1"
        class="text-title-large text-center mb-5 mt-3"
      >
        {{ $t('login.password.title') }}
      </v-card-title>
    </v-card-item>
    <v-card-text>
      <p class="mb-5 text-medium-emphasis">{{ $t('login.status.password_change_required') }}</p>
      <PasswordForm
        :id="formId"
        v-model:valid="valid"
        autofocus
        @saved="emit('saved')"
      />
    </v-card-text>
    <v-card-actions class="justify-end">
      <v-btn
        variant="text"
        :prepend-icon="mdiLogout"
        :disabled="store.save.busy"
        @click="emit('logout')"
      >
        {{ $t('login.actions.logout') }}
      </v-btn>
      <v-btn
        type="submit"
        :form="formId"
        color="primary"
        variant="flat"
        :disabled="!valid"
        :loading="store.save.busy"
      >
        {{ $t('login.password.save') }}
      </v-btn>
    </v-card-actions>
  </v-card>
</template>
