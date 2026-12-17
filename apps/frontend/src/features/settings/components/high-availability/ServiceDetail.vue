<script setup lang="ts">
import { computed } from 'vue'
import { msg } from '@shared/i18n/message'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useMessage } from '@/lib/useMessage'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../common/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useHasyncStatusStore, type ServiceAction } from '../../stores/high-availability/status'

/**
 * Drawer for one service of the backup firewall. It reads the service from the
 * list that the tab loads, and has nothing to save. Its actions are on the
 * backup firewall's service, and take as long as the firewall takes: the drawer
 * stays open and usable meanwhile, with the other actions disabled.
 */
const props = defineProps<{ id: string }>()

const store = useHasyncStatusStore()
const { render } = useMessage()

const service = computed(() => store.services.rows.find(({ key }) => key === props.id))

const isPending = computed(
  () => store.versions.loading || store.services.loading || !store.isLoaded
)
const state = computed(() => {
  if (service.value) return undefined
  if (isPending.value) return 'loading' as const
  // The page behind says that the status did not load.
  if (store.loadError) return undefined
  return 'error' as const
})
// A peer that does not answer has no services to find.
const stateMessage = computed(() =>
  render(
    store.connection === 'unreachable'
      ? msg('settings.high_availability.status.unreachable')
      : msg('settings.common.drawer.not_found')
  )
)

function run(action: ServiceAction) {
  if (service.value) void store.act.run({ action, service: service.value })
}

const isRunning = (action: ServiceAction) =>
  service.value !== undefined && store.act.running === `${action}:${service.value.key}`
</script>

<template>
  <DetailDrawer
    :title="service?.description ?? $t('settings.high_availability.status.title_one')"
    :close-to="settingsPaths.highAvailabilityStatus"
  >
    <!-- Always mounted, for its live region. -->
    <StateNotice v-bind="state === 'error' ? { state, message: stateMessage } : { state }" />
    <template v-if="service">
      <SettingsCard :title="$t('settings.high_availability.status.sections.service')">
        <template #info>
          <InfoList
            :items="[
              [$t('settings.high_availability.status.fields.service.label'), service.name],
              [
                $t('settings.high_availability.status.fields.description.label'),
                service.description,
              ],
              ...(service.instance
                ? ([
                    [
                      $t('settings.high_availability.status.fields.instance.label'),
                      service.instance,
                    ],
                  ] as [string, string][])
                : []),
              [
                $t('settings.high_availability.status.fields.status.label'),
                service.running
                  ? $t('settings.high_availability.status.state.running')
                  : $t('settings.high_availability.status.state.stopped'),
              ],
            ]"
          />
        </template>
      </SettingsCard>

      <SettingsCard
        :title="$t('settings.high_availability.status.sections.backup')"
        :description="$t('settings.high_availability.status.sections.backup_description')"
      >
        <template #notice>
          <Notice v-if="store.act.busy">
            {{ $t('settings.high_availability.status.busy') }}
          </Notice>
          <ActionError :action="store.act" />
        </template>
        <template #actions>
          <template v-if="service.running">
            <ConfirmingButton
              variant="outlined"
              size="small"
              :title="
                $t('settings.high_availability.status.actions.restart.title', {
                  service: service.description,
                })
              "
              :message="
                $t('settings.high_availability.status.actions.restart.message', {
                  service: service.description,
                })
              "
              :confirm-label="$t('settings.high_availability.status.actions.restart.proceed')"
              :loading="isRunning('restart')"
              :disabled="store.act.busy"
              @confirm="run('restart')"
            >
              {{ $t('settings.high_availability.status.actions.restart.label') }}
            </ConfirmingButton>
            <ConfirmingButton
              v-if="service.canStop"
              color="error"
              variant="outlined"
              size="small"
              :title="
                $t('settings.high_availability.status.actions.stop.title', {
                  service: service.description,
                })
              "
              :message="$t('settings.high_availability.status.actions.stop.message')"
              :confirm-label="$t('settings.high_availability.status.actions.stop.proceed')"
              :loading="isRunning('stop')"
              :disabled="store.act.busy"
              @confirm="run('stop')"
            >
              {{ $t('settings.high_availability.status.actions.stop.label') }}
            </ConfirmingButton>
          </template>
          <ConfirmingButton
            v-else
            variant="outlined"
            size="small"
            :title="
              $t('settings.high_availability.status.actions.start.title', {
                service: service.description,
              })
            "
            :message="
              $t('settings.high_availability.status.actions.start.message', {
                service: service.description,
              })
            "
            :confirm-label="$t('settings.high_availability.status.actions.start.proceed')"
            :loading="isRunning('start')"
            :disabled="store.act.busy"
            @confirm="run('start')"
          >
            {{ $t('settings.high_availability.status.actions.start.label') }}
          </ConfirmingButton>
        </template>
      </SettingsCard>
    </template>
    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>
