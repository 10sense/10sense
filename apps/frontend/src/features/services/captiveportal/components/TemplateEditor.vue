<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import RequiredMark from '@/features/app/components/form/RequiredMark.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { useActionError } from '@/features/app/composables/useActionError'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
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
const closeAfter = useCloseAfter(servicesPaths.captivePortalTemplates)
onMounted(() => {
  if (!zones.list.loaded && !zones.list.loading) void zones.list.load()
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

// Provides `dirty` to the drawer.
const { dirty } = useFormChecks({
  // A cleared file input gives undefined.
  values: computed(() => ({ name: name.value, file: file.value ?? null })),
  saved: () => ({ name: template.value?.name ?? '', file: null }),
  validator: null,
  verify: () => undefined,
  validations: ref({}),
})

const usedBy = computed(() => (props.id ? (store.usedBy.get(props.id) ?? []) : []))
/** A new template needs its file; a saved one keeps its own unless another is chosen. */
const ready = computed(() => name.value.trim() !== '' && (!!props.id || file.value !== null))

// Its form, which shows the error, is not there while the list loads or once it is gone.
const { error: saveError } = useActionError(
  store.save,
  () => !props.id || (!!template.value && !store.list.loading)
)
/** `FormDrawer`'s view: a saved template comes from the list. */
const editor = computed(() => ({
  detail: !props.id || template.value ? {} : null,
  loading: !!props.id && store.list.loading,
  // The list is the page's: any other failure to load it is reported there.
  loadError: store.list.denied ? store.list.error : null,
  denied: !!props.id && store.list.denied,
  validations: {},
  saving: store.save.busy,
  saveError: saveError.value,
}))

async function submit() {
  if (!ready.value) return
  const upload = {
    ...(props.id ? { id: props.id } : {}),
    name: name.value.trim(),
    ...(file.value ? { file: file.value } : {}),
  }
  await closeAfter(() => store.save.run(upload))
}

function remove() {
  const current = template.value
  if (current) void closeAfter(() => store.removal.run(current.id, current.name))
}
</script>

<template>
  <FormDrawer
    :title="
      id
        ? $t('services.captive_portal.templates.title_one')
        : $t('services.captive_portal.templates.add')
    "
    :close-to="servicesPaths.captivePortalTemplates"
    form-id="captive-portal-template"
    :editor="editor"
    :unavailable="
      id && !template && store.isLoaded && !store.list.error
        ? $t('services.captive_portal.templates.gone')
        : undefined
    "
    :save-disabled="!ready"
    :clean="!dirty"
    :save-hint="ready ? undefined : $t('services.captive_portal.templates.hint')"
    @submit="submit"
  >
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
        <v-file-input
          id="captive-portal-template-file"
          v-model="file"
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

      <DangerZoneSection :title="$t('services.common.danger_zone')">
        <ActionError :action="store.removal" />
        <template #actions>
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
        </template>
      </DangerZoneSection>
    </template>
  </FormDrawer>
</template>
