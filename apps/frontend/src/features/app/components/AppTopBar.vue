<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useDefaults } from 'vuetify'
import { mdiAccount, mdiCircleHalfFull, mdiKey, mdiLogout } from '@mdi/js'
import { useAuthStore } from '@/features/login/stores/authStore'
import { multiMode } from '@/lib/mode'
import { useSessionStore } from '@/store/sessionStore'
import { sectionForPath, sectionKey } from '../sections'
import { useShellStore } from '../stores/shellStore'
import PendingIndicator from '../reconfigure/PendingIndicator.vue'
import SystemStatusMenu from './SystemStatusMenu.vue'
import TopBarIdentity from './TopBarIdentity.vue'
import TopBarInstanceMenu from './TopBarInstanceMenu.vue'

// Its buttons are compact (plugins/vuetify.ts).
useDefaults()

const route = useRoute()
const shell = useShellStore()
const { dark } = storeToRefs(shell)
const section = computed(() => sectionForPath(route.path))

// Mock: a static identity, unless the firewall's login session names the user
// (plugin mode).
const session = useSessionStore()
const username = computed(() => session.username ?? 'root')

const router = useRouter()
const auth = useAuthStore()

// The login page reports a failed logout, so go there either way.
async function logout() {
  await auth.logout()
  await router.push({ name: 'Login' })
}
</script>

<template>
  <!-- The app bar's content (AppShellLayout): the bar is the header landmark. -->
  <div class="d-flex align-self-stretch flex-grow-1">
    <div
      v-if="section"
      class="d-none d-md-flex align-center ga-2 px-3 border-e text-primary bg-surface"
    >
      <v-icon
        :icon="section.icon"
        aria-hidden="true"
      />
      <span>{{ $t(sectionKey(section.id, 'label')) }}</span>
    </div>
    <div class="flex-grow-1 d-flex justify-center">
      <TopBarInstanceMenu v-if="multiMode" />
      <TopBarIdentity v-else />
    </div>
    <div class="d-flex align-center ga-2 px-3">
      <PendingIndicator />
      <SystemStatusMenu />
      <v-btn
        class="border-0"
        variant="outlined"
        size="small"
        :aria-pressed="dark"
        :aria-label="$t('app.top_bar.dark_theme')"
        :title="$t('app.top_bar.dark_theme')"
        @click="shell.toggleTheme()"
        :icon="mdiCircleHalfFull"
      />
      <!-- Multi-admin has no firewall session, so there is no user. -->
      <v-menu
        v-if="!multiMode"
        location="bottom end"
      >
        <template #activator="{ props: activator }">
          <v-btn
            v-bind="activator"
            variant="text"
            size="small"
            :icon="mdiAccount"
            :aria-label="$t('app.top_bar.user_menu')"
          />
        </template>
        <v-list
          role="menu"
          :aria-label="$t('app.top_bar.user_menu')"
        >
          <v-list-item
            role="menuitem"
            disabled
            aria-disabled="true"
            :title="username"
          />
          <v-divider />
          <v-list-item
            role="menuitem"
            to="/password"
            :prepend-icon="mdiKey"
            :title="$t('app.top_bar.password')"
          />
          <v-list-item
            role="menuitem"
            :prepend-icon="mdiLogout"
            :title="$t('app.top_bar.logout')"
            @click="logout"
          />
        </v-list>
      </v-menu>
    </div>
  </div>
</template>
