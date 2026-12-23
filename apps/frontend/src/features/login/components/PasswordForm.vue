<script setup lang="ts">
import { computed, onMounted, reactive, watchEffect } from 'vue'
import { useDefaults } from 'vuetify'
import ActionError from '@/features/app/components/ActionError.vue'
import { usePasswordStore } from '../stores/password'

/**
 * The fields of a password change. The frame and its buttons are the parent's: a submit
 * button reaches the form by its `id`.
 */
defineProps<{
  /** Takes the focus when it appears, where no dialog gives it. */
  autofocus?: boolean
}>()
const emit = defineEmits<{ saved: [] }>()
/** Whether the fields may be sent. */
const valid = defineModel<boolean>('valid')

// Its fields are comfortable (plugins/vuetify.ts).
useDefaults()

const store = usePasswordStore()
// Kept in the component, not in the store: they should live no longer than the form.
const empty = () => ({ current: '', password: '', confirm: '' })
const account = reactive(empty())

const mismatch = computed(() => account.confirm !== '' && account.confirm !== account.password)
// Not Vuetify's own form state: the firewall's messages count there as invalid, and
// would keep the same values from being sent again.
watchEffect(() => {
  valid.value =
    account.current !== '' && account.password !== '' && account.confirm === account.password
})

onMounted(store.reset)

async function submit() {
  if (!(await store.save.run({ ...account }))) return
  Object.assign(account, empty())
  emit('saved')
}
</script>

<template>
  <v-form @submit.prevent="submit">
    <ActionError :action="store.save" />
    <v-text-field
      id="current-password"
      :autofocus="autofocus"
      v-model="account.current"
      @update:model-value="store.edited('current')"
      type="password"
      autocomplete="current-password"
      required
      :label="$t('login.password.fields.current.label')"
      :error-messages="store.validations.current"
      :aria-invalid="!!store.validations.current"
      class="mt-2"
    />
    <v-text-field
      id="new-password"
      v-model="account.password"
      @update:model-value="store.edited('password')"
      type="password"
      autocomplete="new-password"
      required
      :label="$t('login.password.fields.password.label')"
      :error-messages="store.validations.password"
      :aria-invalid="!!store.validations.password"
      class="mt-2"
    />
    <v-text-field
      id="confirm-password"
      v-model="account.confirm"
      @update:model-value="store.edited('confirm')"
      type="password"
      autocomplete="new-password"
      required
      :label="$t('login.password.fields.confirm.label')"
      :error-messages="
        mismatch ? $t('login.password.fields.confirm.mismatch') : store.validations.confirm
      "
      :aria-invalid="mismatch || !!store.validations.confirm"
      class="mt-2"
    />
  </v-form>
</template>
