<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { BFormFile } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import RequiredMark from '@/features/app/components/form/RequiredMark.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatList } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useCaptivePortalTemplatesStore } from '../stores/templates'
import { useCaptivePortalZonesStore } from '../stores/zones'
import { mdiDownload } from '@mdi/js'

/**
 * A login page template: its name and zip file, as upstream's upload dialog,
 * which replaces the file of a template of the same name. A saved one also
 * downloads, and is removed in its danger zone.
 */
const props = defineProps<{ id?: string }>()
const store = useCaptivePortalTemplatesStore()
const zones = useCaptivePortalZonesStore()
const router = useRouter()
onMounted(() => {
  if (zones.list.empty === null && !zones.list.loading) void zones.list.load()
})

const template = computed(() =>
  props.id ? store.list.rows.find(({ id }) => id === props.id) : undefined
)
const name = ref('')
const file = ref<File | null>(null)
watch(
  template,
  (current) => {
    name.value = current?.name ?? ''
    file.value = null
  },
  { immediate: true }
)

const usedBy = computed(() => (props.id ? (store.usedBy.get(props.id) ?? []) : []))
/** A new template needs its file; a saved one keeps its own unless another is chosen. */
const ready = computed(() => name.value.trim() !== '' && (!!props.id || file.value !== null))

/** `DetailForm`'s view: a saved template comes from the list. */
const editor = computed(() => ({
  detail: !props.id || template.value ? {} : null,
  loading: !!props.id && store.list.loading,
  loadError: props.id ? store.list.error : null,
  validations: {},
  saving: store.save.busy,
  saveError: store.save.error,
}))

async function submit() {
  if (!ready.value) return
  const upload = {
    ...(props.id ? { id: props.id } : {}),
    name: name.value.trim(),
    ...(file.value ? { file: file.value } : {}),
  }
  if (await store.save.run(upload)) await router.push(servicesPaths.captivePortalTemplates)
}

async function remove() {
  if (template.value && (await store.removal.run(template.value.id, template.value.name))) {
    await router.push(servicesPaths.captivePortalTemplates)
  }
}
</script>

<template>
  <DetailForm
    :title="
      id
        ? $t('services.captive_portal.templates.title_one')
        : $t('services.captive_portal.templates.add')
    "
    :close-to="servicesPaths.captivePortalTemplates"
    form-id="captive-portal-template"
    :editor="editor"
    :save-disabled="!ready"
    :save-hint="ready ? undefined : $t('services.captive_portal.templates.hint')"
    @submit="submit"
  >
    <StateNotice
      v-if="id && !template && store.isLoaded"
      state="empty"
      :message="$t('services.captive_portal.templates.gone')"
    />
    <template v-else>
      <section class="border rounded pa-4 mb-3">
        <TextField
          id="captive-portal-template-name"
          v-model="name"
          :label="$t('services.captive_portal.templates.fields.name.label')"
          :help="$t('services.captive_portal.templates.fields.name.help')"
          :placeholder="$t('app.form.required_placeholder')"
          required
        />
        <div class="mb-3">
          <label
            for="captive-portal-template-file"
            class="text-body-medium font-weight-medium d-block mb-1"
            >{{ $t('services.captive_portal.templates.fields.file.label')
            }}<RequiredMark
              v-if="!id"
              :filled="file !== null"
          /></label>
          <BFormFile
            id="captive-portal-template-file"
            v-model="file"
            plain
            accept=".zip"
            aria-describedby="captive-portal-template-file-help"
          />
          <div
            id="captive-portal-template-file-help"
            class="text-body-small text-medium-emphasis mt-1"
          >
            {{
              id
                ? $t('services.captive_portal.templates.fields.file.replace')
                : $t('services.captive_portal.templates.fields.file.help')
            }}
          </div>
        </div>
        <dl
          v-if="id"
          class="mb-0"
        >
          <dt class="text-body-small font-weight-regular text-medium-emphasis">
            {{ $t('services.captive_portal.templates.columns.used_by') }}
          </dt>
          <dd class="mb-0">
            <template v-if="usedBy.length">{{ formatList(usedBy) }}</template>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </dd>
        </dl>
      </section>

      <template v-if="template">
        <ActionError :action="store.download" />
        <div class="mb-3">
          <v-btn
            variant="tonal"
            :disabled="store.download.busy"
            @click="store.download.run(template.fileid)"
          >
            <v-icon
              :icon="mdiDownload"
              class="me-2"
              aria-hidden="true"
            />
            {{ $t('services.captive_portal.templates.download') }}
          </v-btn>
        </div>

        <DangerZoneSection aria-labelledby="captive-portal-template-danger">
          <h2
            id="captive-portal-template-danger"
            class="text-body-large font-weight-semibold mb-3"
          >
            {{ $t('services.common.danger_zone') }}
          </h2>
          <ActionError :action="store.removal" />
          <div>
            <ConfirmingButton
              color="error"
              variant="flat"
              size="small"
              :title="$t('services.captive_portal.templates.remove.title')"
              :message="$t('services.captive_portal.templates.remove.message')"
              :confirm-label="$t('services.captive_portal.templates.remove.label')"
              :loading="store.removal.busy"
              @confirm="remove"
            >
              {{ $t('services.captive_portal.templates.remove.label') }}
            </ConfirmingButton>
          </div>
        </DangerZoneSection>
      </template>
    </template>
  </DetailForm>
</template>
