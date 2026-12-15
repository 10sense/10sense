<script setup lang="ts">
import { computed, ref } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useUsersStore } from '../stores/users'

/**
 * The OTP seed in the user drawer (the model). One that the user already has is
 * hidden until asked for; a new one is shown, as it goes into an authenticator.
 *
 * Not a password input: next to the password it would look like its
 * confirmation, and a browser that fills in both would replace the seed. While
 * hidden, the field is read-only and does not hold the seed.
 */
defineProps<{ error?: string }>()
const seed = defineModel<string>({ required: true })

const text = useFieldText('settings.users.users')
const { newSeed } = useUsersStore()

const hadSeed = seed.value !== ''
const isHidden = ref(hadSeed)
const shownSeed = computed({
  get: () => (isHidden.value ? '' : seed.value),
  set(value) {
    // A script, such as a password manager's, can write to a read-only field.
    if (!isHidden.value) seed.value = value
  },
})

function generate() {
  // The answer is lost on a drawer that shows another user by then.
  void newSeed.run((generated) => {
    seed.value = generated
    isHidden.value = false
  })
}
</script>

<template>
  <SettingsCard :title="text.section('otp')">
    <template #notice>
      <ActionError :action="newSeed" />
    </template>
    <TextField
      id="user-otp_seed"
      v-model="shownSeed"
      type="text"
      autocomplete="off"
      :readonly="isHidden"
      :placeholder="isHidden ? $t('settings.users.users.seed.hidden') : undefined"
      :label="text.label('otp_seed')"
      :help="text.help('otp_seed')"
      :error="error"
    >
      <template
        v-if="hadSeed"
        #append
      >
        <BButton
          variant="outline-secondary"
          @click="isHidden = !isHidden"
        >
          {{
            isHidden ? $t('settings.users.users.seed.show') : $t('settings.users.users.seed.hide')
          }}
        </BButton>
      </template>
    </TextField>
    <template #actions>
      <BButton
        variant="outline-secondary"
        size="sm"
        :loading="newSeed.busy"
        :loading-text="$t('common.loading')"
        :disabled="newSeed.busy"
        @click="generate"
      >
        {{ $t('settings.users.users.seed.generate') }}
      </BButton>
    </template>
  </SettingsCard>
</template>
