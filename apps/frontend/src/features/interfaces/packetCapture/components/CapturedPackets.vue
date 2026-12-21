<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import { viewLimit } from '../models'
import type { CapturedInterface } from '../stores/packetCapture'

/**
 * The packets of a job, per interface, as tcpdump printed them: in a box of
 * fixed height that scrolls, as a capture has up to about 500 per interface.
 * The box takes the keyboard focus, so that it scrolls without a mouse.
 */
defineProps<{ groups: CapturedInterface[] }>()

const { t } = useTranslation()

/** tcpdump's time, `2026-12-21T14:00:00.123456`, without the `T`. */
const time = (timestamp: string) => timestamp.replace('T', ' ')
</script>

<template>
  <v-sheet
    height="24rem"
    class="overflow-y-auto"
    role="region"
    tabindex="0"
    :aria-label="t('interfaces.packet_capture.packets.title')"
  >
    <section
      v-for="group in groups"
      :key="group.device"
      class="mb-3"
    >
      <h4 class="text-title-small mb-1">
        {{
          group.name
            ? t('interfaces.packet_capture.packets.interface', {
                name: group.name,
                device: group.device,
              })
            : group.device
        }}
        <span class="text-medium-emphasis font-weight-regular">
          ·
          {{ t('interfaces.packet_capture.packets.count', { count: group.packets.length }) }}
        </span>
      </h4>
      <p
        v-if="group.packets.length > viewLimit"
        class="text-body-small text-medium-emphasis mb-1"
      >
        {{ t('interfaces.packet_capture.packets.truncated') }}
      </p>
      <div
        v-for="(packet, index) in group.packets"
        :key="index"
        class="border-b py-2"
      >
        <div class="d-flex flex-wrap ga-2 text-body-small text-medium-emphasis">
          <span>{{ time(packet.timestamp) }}</span>
          <span v-if="packet.src || packet.dst">{{
            t('interfaces.packet_capture.packets.route', { src: packet.src, dst: packet.dst })
          }}</span>
        </div>
        <pre class="text-body-small text-pre-wrap text-break mb-0">{{ packet.raw }}</pre>
      </div>
    </section>
  </v-sheet>
</template>
