<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BButton, BDropdown, BDropdownItemButton } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faLock } from '@fortawesome/free-solid-svg-icons'
import { useMessage } from '@/lib/useMessage'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../../components/common/OutputBlock.vue'
import FirmwareJobPanel from '../../components/updates/FirmwareJobPanel.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useFirmwareInfoStore } from '../../stores/updates/firmwareInfo'
import { useFirmwareLogStore } from '../../stores/updates/firmwareLog'
import { useFirmwareJobStore } from '../../stores/updates/job'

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
  <SettingsPage page="updates">
    <BDropdown
      variant="primary"
      class="mb-3"
      :disabled="job.busy"
    >
      <template #button-content>
        <FontAwesomeIcon
          :icon="faLock"
          class="me-2"
          aria-hidden="true"
        />{{ $t('settings.updates.audit.run') }}
      </template>
      <BDropdownItemButton @click="run('cleanup')">
        {{ $t('settings.updates.audit.actions.cleanup') }}
      </BDropdownItemButton>
      <BDropdownItemButton @click="run('connection')">
        {{ $t('settings.updates.audit.actions.connection') }}
      </BDropdownItemButton>
      <BDropdownItemButton @click="run('health')">
        {{ $t('settings.updates.audit.actions.health') }}
      </BDropdownItemButton>
      <BDropdownItemButton @click="run('audit')">
        {{ $t('settings.updates.audit.actions.security') }}
      </BDropdownItemButton>
      <BDropdownItemButton
        v-if="hasLog"
        @click="showLog"
      >
        {{ $t('settings.updates.audit.actions.upgrade') }}
      </BDropdownItemButton>
    </BDropdown>

    <!-- Always there: it follows the job that runs. -->
    <FirmwareJobPanel :dismissed="showing === 'log'" />

    <section
      v-if="showing === 'log'"
      class="card card-body mb-3"
      :aria-label="$t('settings.updates.audit.log.title')"
    >
      <h2 class="fs-6 fw-semibold mb-2">{{ $t('settings.updates.audit.log.title') }}</h2>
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
      <BButton
        variant="outline-secondary"
        size="sm"
        class="align-self-start mt-2"
        :disabled="log.loading || !log.text"
        @click="clearLog"
      >
        {{ $t('settings.updates.audit.log.clear') }}
      </BButton>
    </section>
  </SettingsPage>
</template>
