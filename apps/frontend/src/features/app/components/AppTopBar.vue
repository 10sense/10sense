<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  BButton,
  BDropdown,
  BDropdownDivider,
  BDropdownItem,
  BDropdownItemButton,
} from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCircleHalfStroke,
  faKey,
  faRightFromBracket,
  faUser,
} from '@fortawesome/free-solid-svg-icons'
import { useAuthStore } from '@/features/login/stores/authStore'
import { multiMode } from '@/lib/mode'
import { useSessionStore } from '@/store/sessionStore'
import { sectionForPath, sectionKey } from '../sections'
import { useShellStore } from '../stores/shellStore'
import AppLogo from './AppLogo.vue'
import SystemStatusMenu from './SystemStatusMenu.vue'
import TopBarIdentity from './TopBarIdentity.vue'
import TopBarInstanceMenu from './TopBarInstanceMenu.vue'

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
  <header class="shell-top d-flex align-items-stretch border-bottom">
    <div class="d-flex align-items-center px-3 border-end fw-semibold shell-name">
      <AppLogo class="shell-logo" />
    </div>
    <div
      v-if="section"
      class="d-flex align-items-center gap-2 px-3 border-end shell-section-tab"
    >
      <FontAwesomeIcon
        :icon="section.icon"
        aria-hidden="true"
      />
      <span>{{ $t(sectionKey(section.id, 'label')) }}</span>
    </div>
    <div class="flex-grow-1 d-flex justify-content-center">
      <TopBarInstanceMenu v-if="multiMode" />
      <TopBarIdentity v-else />
    </div>
    <div class="d-flex align-items-center gap-2 px-3">
      <SystemStatusMenu />
      <BButton
        class="border-0"
        variant="outline-secondary"
        size="sm"
        :aria-pressed="dark"
        :aria-label="$t('app.top_bar.dark_theme')"
        :title="$t('app.top_bar.dark_theme')"
        @click="shell.toggleTheme()"
      >
        <FontAwesomeIcon
          :icon="faCircleHalfStroke"
          aria-hidden="true"
        />
      </BButton>
      <!-- Multi-admin has no firewall session, so there is no user. -->
      <BDropdown
        v-if="!multiMode"
        size="sm"
        variant="outline-secondary"
        toggle-class="border-0"
        end
        no-caret
        :toggle-text="$t('app.top_bar.user_menu')"
      >
        <template #button-content>
          <FontAwesomeIcon
            :icon="faUser"
            aria-hidden="true"
          />
          <span class="visually-hidden">{{ $t('app.top_bar.user_menu') }}</span>
        </template>
        <BDropdownItemButton disabled>{{ username }}</BDropdownItemButton>
        <BDropdownDivider />
        <BDropdownItem to="/password">
          <FontAwesomeIcon
            :icon="faKey"
            class="me-2"
            fixed-width
            aria-hidden="true"
          />
          {{ $t('app.top_bar.password') }}
        </BDropdownItem>
        <BDropdownItemButton @click="logout">
          <FontAwesomeIcon
            :icon="faRightFromBracket"
            class="me-2"
            fixed-width
            aria-hidden="true"
          />
          {{ $t('app.top_bar.logout') }}
        </BDropdownItemButton>
      </BDropdown>
    </div>
  </header>
</template>

<style scoped>
.shell-top {
  height: var(--shell-top-h);
  background: var(--bs-tertiary-bg);
}
.shell-name {
  min-width: 10rem;
}
.shell-logo {
  height: 1.75rem;
  width: auto;
}
.shell-section-tab {
  color: var(--bs-primary);
  background: var(--bs-body-bg);
}
</style>
