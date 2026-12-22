<script setup lang="ts">
const props = defineProps<{ running: OutboundMode | null; chosen: OutboundMode }>();

const { t } = useI18n();

// What postfix runs with, not the choice in the form.
const RUNNING = {
  local: { color: "info", icon: "i-lucide-server" },
  relay: { color: "warning", icon: "i-lucide-route" },
} satisfies Record<OutboundMode, { color: "info" | "warning"; icon: string }>;

const running = computed(() => (props.running ? { mode: props.running, ...RUNNING[props.running] } : null));
</script>

<template>
  <div class="flex items-center gap-2 flex-wrap">
    <span v-if="running && running.mode !== chosen" class="text-xs text-muted">
      {{ t("config.postfix.outbound.running.notApplied") }}
    </span>
    <UTooltip :text="t('config.postfix.outbound.running.hint')">
      <UBadge v-if="running" :color="running.color" variant="solid" size="lg" :icon="running.icon">
        {{ t(`config.postfix.outbound.running.${running.mode}`) }}
      </UBadge>
      <UBadge v-else color="neutral" variant="subtle" size="lg" icon="i-lucide-circle-help">
        {{ t("config.postfix.outbound.running.unknown") }}
      </UBadge>
    </UTooltip>
  </div>
</template>
