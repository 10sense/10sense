<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import LoginForm from '../components/LoginForm.vue'
import PasswordChangeCard from '../components/PasswordChangeCard.vue'
import AppLogo from '@/features/app/components/shell/AppLogo.vue'
import { useAuthStore } from '@/features/app/stores/authStore'
import { useSessionStore } from '@/store/sessionStore'

const store = useAuthStore()
const { busy, leaving, error } = storeToRefs(store)
const session = useSessionStore()
// The session guard loads this page so when a session is lost (features/login/guard.ts).
if ('expired' in useRoute().query) store.expired()

// The guard lets a signed-in user in only to change a required password.
const forced = computed(() => session.status === 'signedIn' && session.passwordChangeRequired)
// Not derived from `error`, which a login clears: the form must stay for that.
const checking = ref(session.status === 'unknown')
const loading = computed(() => checking.value || busy.value || leaving.value)

async function passwordSaved() {
  await store.check()
  // The login form shows the error, and its next login finds the session again.
  if (error.value) session.signedOut()
}

// The guard has asked already, unless the firewall did not answer.
onMounted(async () => {
  if (checking.value) await store.check()
  checking.value = false
})
</script>

<template>
  <main class="flex-grow-1 d-flex flex-column justify-center pa-4">
    <v-container class="login-logo pa-0 mb-5">
      <AppLogo class="d-block w-100" />
    </v-container>

    <LoginForm
      v-if="!forced"
      class="login-card w-100 mx-auto"
      :loading="loading"
    />

    <PasswordChangeCard
      v-else
      class="login-card w-100 mx-auto"
      :loading="loading"
      :inert="leaving"
      @saved="passwordSaved"
      @logout="store.logout({ stay: true })"
    />
  </main>
</template>

<style scoped>
.login-card {
  max-width: 24rem;
}

.login-logo {
  max-width: 10rem;
}
</style>
