<script setup lang="ts">
const props = defineProps<{ mechanisms: string[] }>();

const { t } = useI18n();
const toast = useToast();

const { plan, loading, error, ready, check } = useRelaySpfPlan(() => props.mechanisms);

function stateOf(domain: RelaySpfDomain) {
  if (domain.multiple) return "multiple";
  if (!domain.published) return "missing";
  return domain.covered ? "ok" : "change";
}

type PlanState = ReturnType<typeof stateOf>;

const STATE_COLOR = {
  ok: "success",
  change: "warning",
  missing: "warning",
  multiple: "error",
} satisfies Record<PlanState, "success" | "warning" | "error">;

const STATE_ICON = {
  ok: "i-lucide-shield-check",
  change: "i-lucide-pencil",
  missing: "i-lucide-shield-x",
  multiple: "i-lucide-copy-x",
} satisfies Record<PlanState, string>;

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
  toast.add({ title: t("config.postfix.outbound.spfPlan.copied"), icon: "i-lucide-copy", color: "success", duration: 1500 });
}
</script>

<template>
  <div class="space-y-3 min-w-0">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span v-if="plan" class="font-medium">
        {{ t("config.postfix.outbound.spfPlan.summary", { ready, total: plan.domains.length }) }}
      </span>
      <span v-else class="text-muted">{{ t("config.postfix.outbound.spfPlan.title") }}</span>
      <UButton icon="i-lucide-refresh-cw" color="neutral" variant="outline" size="xs" :loading="loading" @click="check()">
        {{ t("config.postfix.outbound.spfPlan.recheck") }}
      </UButton>
    </div>

    <p v-if="!mechanisms.length" class="text-muted">{{ t("config.postfix.outbound.spfPlan.noMechanism") }}</p>
    <p v-else-if="error" class="text-error">{{ t("config.postfix.outbound.spfPlan.failed", { error }) }}</p>
    <USkeleton v-else-if="!plan && loading" class="h-24 w-full" />
    <p v-else-if="plan && !plan.domains.length" class="text-muted">{{ t("config.postfix.outbound.spfPlan.noDomain") }}</p>

    <ul v-if="plan && mechanisms.length" class="space-y-3">
      <li
        v-for="domain in plan.domains"
        :key="domain.domain"
        class="rounded-md border border-default bg-default p-3 space-y-2 min-w-0 text-default"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-sm font-medium break-all">{{ domain.domain }}</span>
          <UBadge :color="STATE_COLOR[stateOf(domain)]" variant="subtle" :icon="STATE_ICON[stateOf(domain)]" size="sm">
            {{ t(`config.postfix.outbound.spfPlan.state.${stateOf(domain)}`) }}
          </UBadge>
        </div>

        <div class="space-y-1">
          <p class="text-xs text-muted">{{ t("config.postfix.outbound.spfPlan.current") }}</p>
          <p v-if="domain.published" class="font-mono text-xs break-all">{{ domain.published }}</p>
          <p v-else class="text-xs italic text-muted">{{ t("config.postfix.outbound.spfPlan.none") }}</p>
        </div>

        <div v-if="domain.relays.some((relay) => !relay.present)" class="flex flex-wrap items-center gap-1">
          <span class="text-xs text-muted">{{ t("config.postfix.outbound.spfPlan.missingTerms") }}</span>
          <UBadge
            v-for="relay in domain.relays.filter((item) => !item.present)"
            :key="relay.spf"
            color="warning"
            variant="outline"
            size="sm"
            class="font-mono"
          >
            {{ relay.spf }}
          </UBadge>
        </div>

        <div v-if="!domain.covered || domain.multiple" class="space-y-1">
          <p class="text-xs text-muted">
            {{ t(domain.published ? "config.postfix.outbound.spfPlan.replaceWith" : "config.postfix.outbound.spfPlan.publish") }}
          </p>
          <div class="bg-elevated rounded-md p-2 flex items-start justify-between gap-2">
            <p class="font-mono text-xs break-all flex-1">{{ domain.recommended }}</p>
            <UButton
              icon="i-lucide-copy"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              :aria-label="t('config.postfix.outbound.spfPlan.copy')"
              @click="copy(domain.recommended)"
            />
          </div>
          <p class="text-xs text-muted">{{ t("config.postfix.outbound.spfPlan.where", { domain: domain.domain }) }}</p>
          <p v-if="domain.multiple" class="text-xs text-error">{{ t("config.postfix.outbound.spfPlan.multipleHint") }}</p>
        </div>
      </li>
    </ul>

    <p v-if="plan && plan.domains.length" class="text-xs text-muted">
      {{ t("config.postfix.outbound.spfPlan.keepsServer", { host: plan.mailHost }) }}
    </p>
  </div>
</template>
