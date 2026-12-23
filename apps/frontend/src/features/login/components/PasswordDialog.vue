<script setup lang="ts">
import { ref, useId } from 'vue'
import AppDialog from '@/features/app/components/AppDialog.vue'
import { usePasswordStore } from '../stores/password'
import PasswordForm from './PasswordForm.vue'

/** The signed-in user changes their own password, from the user menu. */
const open = defineModel<boolean>({ required: true })

const store = usePasswordStore()
const formId = useId()
const valid = ref(false)
</script>

<template>
  <AppDialog
    v-model="open"
    :title="$t('login.password.title')"
    :locked="store.save.busy"
    initial-focus="#current-password"
  >
    <PasswordForm
      :id="formId"
      v-model:valid="valid"
      @saved="open = false"
    />
    <template #footer="{ cancel }">
      <v-btn
        variant="text"
        :disabled="store.save.busy"
        @click="cancel"
      >
        {{ $t('common.cancel') }}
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
    </template>
  </AppDialog>
</template>
