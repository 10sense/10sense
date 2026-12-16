<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import type { ParseKeys } from 'i18next'
import { storeToRefs } from 'pinia'
import { BAlert, BCard, BSpinner } from 'bootstrap-vue-next'
import LoginForm from '../components/LoginForm.vue'
import { useAuthStore, type AuthError } from '../stores/authStore'

const errorKeys = {
  invalidCredentials: 'login.errors.invalid_credentials',
  csrf: 'login.errors.csrf',
  rejected: 'login.errors.rejected',
  unavailable: 'login.errors.unavailable',
} as const satisfies Record<AuthError, ParseKeys>

const route = useRoute()
const router = useRouter()
const store = useAuthStore()
const { status, busy, error, errorDetail, username, passwordChangeRequired } = storeToRefs(store)

// Set from a successful login until the dashboard replaces this page. The card
// keeps the form meanwhile, so the signed-in content never flashes up.
const redirecting = ref(false)

// Only a login leads from signedOut to signedIn. The watcher runs before the
// render that would show the signed-in content. A required password change
// keeps the user here, where the card links to it.
watch(status, (now, before) => {
  if (before === 'signedOut' && now === 'signedIn' && !passwordChangeRequired.value) void enter()
})
const signedIn = computed(() => status.value === 'signedIn' && !redirecting.value)
const signedOut = computed(() => status.value === 'signedOut' || redirecting.value)
const loading = computed(() => status.value === 'checking' || busy.value || redirecting.value)

/** Where the session guard came from, if it is a page of this app. */
function landing(): RouteLocationRaw {
  const { redirect } = route.query
  const local = typeof redirect === 'string' && /^\/(?![/\\])/.test(redirect)
  return local && !redirect.startsWith('/login') ? redirect : { name: 'Dashboard' }
}

async function enter() {
  redirecting.value = true
  if (await router.replace(landing())) redirecting.value = false
}

onMounted(() => store.check())
</script>

<template>
  <main class="login d-flex flex-column justify-center pa-4">
    <BCard
      class="login-card w-100 mx-auto"
      :class="{ 'login-card--loading': loading }"
      :aria-busy="loading"
      :inert="redirecting"
      style="max-width: 24rem"
    >
      <h1 class="text-headline-small mb-3">{{ $t('login.title') }}</h1>

      <!-- bootstrap-vue-next 1.5.0 bug: BAlert always sets tabindex="0" (an extra tab stop on a non-interactive element). -->
      <BAlert
        id="login-error"
        :model-value="!!error"
        variant="danger"
      >
        {{ error ? $t(errorKeys[error], { detail: errorDetail }) : '' }}
      </BAlert>

      <div role="status">
        <p
          v-if="status === 'checking'"
          class="mb-0"
        >
          <BSpinner
            small
            class="me-2"
            aria-hidden="true"
          />
          {{ $t('login.status.checking') }}
        </p>
        <p v-else-if="signedIn">
          {{
            username ? $t('login.status.signed_in_as', { username }) : $t('login.status.signed_in')
          }}
        </p>
      </div>

      <template v-if="signedIn">
        <p v-if="passwordChangeRequired">
          {{ $t('login.status.password_change_required') }}
          <a href="/ui/user_portal">{{ $t('login.actions.change_password') }}</a>
        </p>
        <v-btn
          variant="tonal"
          @click="store.logout()"
        >
          {{ $t('login.actions.logout') }}
        </v-btn>
      </template>

      <template v-else-if="signedOut">
        <v-btn
          v-if="error === 'unavailable' || error === 'rejected'"
          variant="text"
          class="px-0 mb-3"
          @click="store.check()"
        >
          {{ $t('login.actions.retry') }}
        </v-btn>
        <LoginForm />
      </template>
    </BCard>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
}

.login-card {
  transition: opacity 0.2s ease-in-out;
}

.login-card--loading {
  opacity: 0.6;
}

@media (prefers-reduced-motion: reduce) {
  .login-card {
    transition: none;
  }
}
</style>
