<script setup lang="ts">
import { mdiCheckCircle } from '@mdi/js'
import { computed, ref } from 'vue'
import type { AuthTesterResult } from '@shared/zod/settings/authentication/servers.dto'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'

/**
 * Card list of a successful authentication test: the outcome in the header, then one open
 * subgroup per thing the firewall knows about the user.
 */
const props = defineProps<{
  /** Whom the result is about. */
  name: string
  result: AuthTesterResult
}>()

const attributes = computed(() => Object.entries(props.result.attributes ?? {}))
// Every subgroup starts open: the answer is to be read, folding is for a long one.
const opened = ref(['groups', 'locations', 'attributes'])
</script>

<template>
  <v-card
    variant="flat"
    elevation="1"
    class="border-success border-opacity-100"
  >
    <v-card-item>
      <v-card-title
        tag="p"
        class="text-wrap text-success"
      >
        <v-icon
          :icon="mdiCheckCircle"
          class="me-2"
        />
        {{ $t('settings.authentication.tester.authenticated', { name }) }}
      </v-card-title>
    </v-card-item>
    <v-divider />
    <v-list
      v-model:opened="opened"
      bg-color="transparent"
      density="compact"
      :lines="false"
    >
      <v-list-group value="groups">
        <template #activator="{ props: activator }">
          <v-list-item
            v-bind="activator"
            class="text-high-emphasis"
            :title="$t('settings.authentication.tester.result.groups')"
          />
        </template>
        <v-list-item
          v-for="group in result.groups"
          :key="group"
          :title="group"
          class="text-medium-emphasis"
        />
        <v-list-item
          v-if="result.groups.length === 0"
          class="text-disabled"
          :subtitle="$t('settings.authentication.tester.result.no_groups')"
        />
      </v-list-group>
      <v-list-group value="locations">
        <template #activator="{ props: activator }">
          <v-list-item
            v-bind="activator"
            class="text-high-emphasis"
            :title="$t('settings.authentication.tester.result.locations')"
          />
        </template>
        <v-list-item
          v-for="location in result.locations"
          :key="location.uri + location.networks.join()"
        >
          <v-list-item-title class="text-wrap text-break text-medium-emphasis">{{
            location.uri
          }}</v-list-item-title>
          <v-list-item-subtitle class="text-break text-disabled opacity-100">
            {{ $t('settings.authentication.tester.result.networks') }}:
            <template v-if="location.networks.length === 0">–</template>
            <div
              v-for="network in location.networks"
              :key="network"
            >
              <IpAddressLabel
                :address="network"
                :context="{ name: 'where-used' }"
              />
            </div>
          </v-list-item-subtitle>
        </v-list-item>
      </v-list-group>
      <v-list-group
        v-if="attributes.length > 0"
        value="attributes"
      >
        <template #activator="{ props: activator }">
          <v-list-item
            v-bind="activator"
            class="text-high-emphasis"
            :title="$t('settings.authentication.tester.result.attributes')"
          />
        </template>
        <v-list-item
          v-for="[attribute, value] in attributes"
          :key="attribute"
        >
          <v-list-item-subtitle class="text-disabled opacity-100">{{
            attribute
          }}</v-list-item-subtitle>
          <v-list-item-title class="text-wrap text-break text-medium-emphasis">
            <CopyableLabel>{{ value || '–' }}</CopyableLabel>
          </v-list-item-title>
        </v-list-item>
      </v-list-group>
    </v-list>
  </v-card>
</template>
