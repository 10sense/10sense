<script setup lang="ts">
import { onMounted } from 'vue'
import { useMessage } from '@/lib/useMessage'
import { useInstanceStore } from '@/store/instanceStore'
import { instanceRowStatus } from '../instanceStatus'
import StatusDot from '../table/StatusDot.vue'
import { mdiCheck, mdiChevronDown } from '@mdi/js'

/** Multi-admin: names the connected firewall and switches to another. */
const instances = useInstanceStore()
const { render } = useMessage()

onMounted(async () => {
  await instances.ensureLoaded()
  await instances.refreshStatuses()
})

// The list too: another tab may have changed it.
async function refresh() {
  await instances.list.load()
  await instances.refreshStatuses()
}

function choose(id: string) {
  if (id !== instances.currentId) instances.connect(id)
}

const statusOf = (id: string) => instanceRowStatus(instances.statuses[id])
</script>

<template>
  <div
    class="d-flex align-center px-2"
    data-testid="instance-menu"
  >
    <v-menu
      location="bottom"
      @update:model-value="(open: boolean) => open && refresh()"
    >
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          variant="text"
          size="small"
          :append-icon="mdiChevronDown"
        >
          <template v-if="instances.current">
            <StatusDot :status="statusOf(instances.current.id)" />{{ instances.current.name }}
          </template>
          <template v-else>{{ $t('multiadmin.menu.select') }}</template>
        </v-btn>
      </template>
      <v-list role="menu">
        <v-list-item
          v-for="instance in instances.enabled"
          :key="instance.id"
          role="menuitem"
          :aria-current="instance.id === instances.currentId ? 'true' : undefined"
          @click="choose(instance.id)"
        >
          <span class="d-flex align-center">
            <StatusDot :status="statusOf(instance.id)" />
            <span class="flex-grow-1">{{ instance.name }}</span>
            <!-- Spelled out when something is wrong. StatusDot already says it
                 to screen readers. -->
            <span
              v-if="['offline', 'key_rejected'].includes(instances.statuses[instance.id] ?? '')"
              class="ms-3 text-body-small text-medium-emphasis"
              aria-hidden="true"
            >
              {{ render(statusOf(instance.id).label) }}
            </span>
            <v-icon
              v-if="instance.id === instances.currentId"
              :icon="mdiCheck"
              class="ms-3"
              aria-hidden="true"
            />
          </span>
        </v-list-item>
        <v-divider v-if="instances.enabled.length > 0" />
        <v-list-item
          role="menuitem"
          to="/multiadmin"
          :title="$t('multiadmin.menu.edit')"
        />
      </v-list>
    </v-menu>
  </div>
</template>
