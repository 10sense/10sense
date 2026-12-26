<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useMessage } from '@/lib/useMessage'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../../components/OutputBlock.vue'
import FirmwareJobPanel from '../components/FirmwareJobPanel.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useFirmwareInfoStore } from '../stores/firmwareInfo'
import { useFirmwareLogStore } from '../stores/firmwareLog'
import { useFirmwareJobStore } from '../stores/job'
import { mdiLock } from '@mdi/js'

/**
 * Upstream's "Run an audit" menu: the audits run as firmware jobs, and their
 * output shows in the job panel below. "Upgrade" is no job: it shows the log
 * of the last major upgrade, offered only while the firewall says it has one.
 */
const { render } = useMessage()
const info = useFirmwareInfoStore()
const job = useFirmwareJobStore()
const log = useFirmwareLogStore()

type Audit = 'cleanup' | 'connection' | 'health' | 'audit'

/** What the area below the menu shows: the job, or the upgrade log. */
const showing = ref<'job' | 'log'>('job')

const hasLog = computed(() => !log.cleared && Boolean(info.product.product_log))

async function run(audit: Audit) {
  showing.value = 'job'
  await job.start(audit)
}

async function showLog() {
  showing.value = 'log'
  await log.load()
}

async function clearLog() {
  await log.clear()
  showing.value = 'job'
}

onMounted(() => void info.load())
</script>

<template>
  <TabPage>
    <!-- Whether there is an upgrade log to show. -->
    <LoadErrorNotice :error="info.error" />
    <v-menu>
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          color="primary"
          variant="flat"
          class="mb-3"
          :disabled="job.busy"
          append-icon="$dropdown"
        >
          <v-icon
            :icon="mdiLock"
            class="me-2"
            aria-hidden="true"
          />{{ $t('settings.updates.audit.run') }}
        </v-btn>
      </template>
      <v-list role="menu">
        <v-list-item
          role="menuitem"
          @click="run('cleanup')"
        >
          {{ $t('settings.updates.audit.actions.cleanup') }}
        </v-list-item>
        <v-list-item
          role="menuitem"
          @click="run('connection')"
        >
          {{ $t('settings.updates.audit.actions.connection') }}
        </v-list-item>
        <v-list-item
          role="menuitem"
          @click="run('health')"
        >
          {{ $t('settings.updates.audit.actions.health') }}
        </v-list-item>
        <v-list-item
          role="menuitem"
          @click="run('audit')"
        >
          {{ $t('settings.updates.audit.actions.security') }}
        </v-list-item>
        <v-list-item
          role="menuitem"
          v-if="hasLog"
          @click="showLog"
        >
          {{ $t('settings.updates.audit.actions.upgrade') }}
        </v-list-item>
      </v-list>
    </v-menu>

    <!-- Always there: it follows the job that runs. -->
    <FirmwareJobPanel :dismissed="showing === 'log'" />

    <section
      v-if="showing === 'log'"
      class="border rounded pa-4 mb-3"
      :aria-label="$t('settings.updates.audit.log.title')"
    >
      <h2 class="text-body-large font-weight-semibold mb-2">
        {{ $t('settings.updates.audit.log.title') }}
      </h2>
      <Notice
        v-if="log.error"
        variant="danger"
      >
        {{ render(log.error) }}
      </Notice>
      <OutputBlock
        v-else
        :label="$t('settings.updates.audit.log.title')"
        :text="log.text"
      />
      <v-btn
        variant="outlined"
        size="small"
        class="align-self-start mt-2"
        :disabled="log.loading || !log.text"
        @click="clearLog"
      >
        {{ $t('settings.updates.audit.log.clear') }}
      </v-btn>
    </section>
  </TabPage>
</template>
