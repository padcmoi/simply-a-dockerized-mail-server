<script setup lang="ts">
definePageMeta({
  requiredGlobal: [
    { resource: "deliverability", action: "access" },
    { resource: "deliverability", action: "run-diagnostics" },
  ],
  requiredDomain: [{ resource: "domain", action: "access" }],
});

const { t } = useI18n();
const toast = useToast();
const { formatDateTime } = useDateTime();
const { set: setBreadcrumb } = useBreadcrumb();
const { domainId, domainFqdn } = useCurrentDomain();
const { apiErrorMessage } = useApiError();
const { run } = useDeliverability(() => domainId.value);

const report = ref<DeliverabilityReport | null>(null);
const running = ref(false);
const failed = ref(false);
const rerunOpen = ref(false);

const bySection = computed(() => {
  const groups = {} as Record<CheckSection, DeliverabilityReport["checks"]>;
  for (const section of DELIVERABILITY_SECTIONS) {
    groups[section] = report.value?.checks.filter((c) => c.section === section) ?? [];
  }
  return groups;
});

const exportItems = computed(() => [
  [
    { label: t("deliverability.exportText"), icon: "i-lucide-file-text", onSelect: () => saveReport("txt") },
    { label: t("deliverability.exportJson"), icon: "i-lucide-file-json", onSelect: () => saveReport("json") },
  ],
]);

const relays = computed(() => (report.value?.outbound?.mode === "relay" ? report.value.outbound.relays.join(", ") : null));

const verdict = computed(() => {
  const counts = report.value?.counts;
  if (!counts) return null;
  if (counts.fail > 0) return "fail" as const;
  if (counts.warn > 0) return "warn" as const;
  return "pass" as const;
});

// Opening the page reads the stored report, and produces one only when there is
// none: nothing here spends an SMTP session unless the button is pressed.
watch(domainId, (id) => id && execute(), { immediate: true });

watch(
  domainFqdn,
  (fqdn) => {
    if (!fqdn) return;
    setBreadcrumb([
      { label: t("nav.domains"), to: "/admin/domains" },
      { label: fqdn, to: `/admin/domains/${fqdn}` },
      { label: t("nav.deliverability") },
    ]);
  },
  { immediate: true }
);

// The file is built here from the report already on screen: nothing is sent
// anywhere to produce it, and what it holds is exactly what is displayed.
function saveReport(format: "txt" | "json") {
  const current = report.value;
  if (!current) return;
  const translated = (prefix: string) => (check: DeliverabilityCheck) => {
    const key = `deliverability.${prefix}.${checkTextId(check.id)}`;
    const text = t(key, check.params ?? {});
    return text === key ? null : text;
  };
  const hint = (check: DeliverabilityCheck) => {
    const text = translated("hints")(check);
    if (!check.params?.relayMode) return text;
    return [text, t("deliverability.relayModeNote")].filter(Boolean).join(" ");
  };
  const content =
    format === "json"
      ? reportAsJson(current)
      : reportAsText(current, {
          title: t("deliverability.title"),
          checkedAt: t("deliverability.checkedAt", { at: formatDateTime(current.checkedAt) }),
          sections: Object.fromEntries(DELIVERABILITY_SECTIONS.map((s) => [s, t(`deliverability.sections.${s}`)])),
          status: Object.fromEntries((["pass", "warn", "fail"] as const).map((s) => [s, t(`deliverability.status.${s}`)])),
          label: (check: DeliverabilityCheck) => translated("checks")(check) ?? check.id,
          hint,
          outbound: relays.value ? t("deliverability.relayMode.title", { relays: relays.value }) : null,
        });
  downloadReport(
    content,
    reportFilename(current.domain, current.checkedAt, format),
    format === "json" ? "application/json" : "text/plain"
  );
}

// Opening the page costs nothing: the API answers the report it kept, and runs
// the checks only when it has none. `refresh` is the button, and the only thing
// that spends an SMTP session and a round of blocklist queries.
function askRerun() {
  rerunOpen.value = true;
}

async function execute(refresh = false) {
  if (!domainId.value) return;
  running.value = true;
  failed.value = false;
  try {
    report.value = await run(refresh);
  } catch (e) {
    failed.value = true;
    toast.add({ title: t("deliverability.failed"), description: apiErrorMessage(e), color: "error" });
  } finally {
    running.value = false;
  }
}
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold>
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-mail-check"
        :title="t('deliverability.title')"
        :description="t('deliverability.description')"
      />
    </PageFold>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <h2 class="font-semibold text-lg">{{ domainFqdn }}</h2>
        <UBadge v-if="report?.mailIp" color="neutral" variant="subtle" class="font-mono text-xs">
          {{ report.mxHost }} · {{ report.mailIp }}
        </UBadge>
      </div>
      <div class="flex items-center gap-2">
        <span v-if="report" class="text-xs text-muted">{{
          t("deliverability.checkedAt", { at: formatDateTime(report.checkedAt) })
        }}</span>
        <UDropdownMenu v-if="report" :items="exportItems">
          <UButton icon="i-lucide-download" color="neutral" variant="subtle" trailing-icon="i-lucide-chevron-down">
            {{ t("deliverability.export") }}
          </UButton>
        </UDropdownMenu>
        <UButton icon="i-lucide-refresh-cw" color="primary" :loading="running" @click="askRerun">
          {{ t("deliverability.rerun") }}
        </UButton>
      </div>
    </div>

    <UAlert
      v-if="report?.outboundChanged"
      color="warning"
      variant="subtle"
      icon="i-lucide-history"
      :title="t('deliverability.outboundChanged.title')"
      :description="t('deliverability.outboundChanged.description')"
    />

    <UAlert
      v-if="relays"
      color="info"
      variant="subtle"
      icon="i-lucide-route"
      :title="t('deliverability.relayMode.title', { relays })"
      :description="t('deliverability.relayMode.description')"
    />

    <UAlert
      v-if="verdict === 'pass'"
      color="success"
      variant="subtle"
      icon="i-lucide-check-check"
      :title="t('deliverability.verdict.passTitle')"
      :description="t('deliverability.verdict.passHint')"
    />
    <UAlert
      v-else-if="verdict === 'warn'"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="t('deliverability.verdict.warnTitle')"
      :description="t('deliverability.verdict.warnHint')"
    />
    <UAlert
      v-else-if="verdict === 'fail'"
      color="error"
      variant="subtle"
      icon="i-lucide-octagon-alert"
      :title="t('deliverability.verdict.failTitle')"
      :description="t('deliverability.verdict.failHint')"
    />

    <div v-if="report" class="grid grid-cols-3 gap-3">
      <UCard v-for="status in ['pass', 'warn', 'fail'] as const" :key="status" :ui="{ body: 'p-3 sm:p-3' }">
        <p class="text-xs text-muted">{{ t(`deliverability.status.${status}`) }}</p>
        <p class="text-2xl font-semibold tabular-nums" :class="`text-${STATUS_COLOR[status]}`">{{ report.counts[status] }}</p>
      </UCard>
    </div>

    <ListSkeleton v-if="running && !report" :columns="4" />

    <UAlert
      v-else-if="failed && !report"
      color="error"
      variant="subtle"
      icon="i-lucide-unplug"
      :title="t('deliverability.failed')"
    />

    <!--
      Columns rather than a grid: the four sections have wildly different
      heights (DNS carries seventeen checks, network identity six), and a grid
      aligns them in rows, so the short one leaves a hole as tall as the long
      one beside it. A column flow packs them and balances the two sides on its
      own, `break-inside-avoid` keeping each card whole.
    -->
    <div v-else-if="report" class="columns-1 xl:columns-2 gap-4">
      <DeliverabilitySection
        v-for="section in DELIVERABILITY_SECTIONS"
        :key="section"
        :section="section"
        :checks="bySection[section]"
        class="break-inside-avoid mb-4"
      />
    </div>

    <UAlert color="neutral" variant="subtle" icon="i-lucide-book-open" :title="t('deliverability.docTitle')">
      <template #description>
        <p>{{ t("deliverability.docHint") }}</p>
      </template>
    </UAlert>

    <!--
      Running again is not destructive, but it is not free either: it opens an
      SMTP session against the server, fetches an HTTPS policy and queries the
      public blocklists in this installation's name, then throws away the report
      that was kept. Warning rather than danger, and the ten clicks make it a
      decision rather than a reflex on a button sitting next to the export.
    -->
    <ConfirmModal
      v-model:open="rerunOpen"
      type="warning"
      :title="t('deliverability.rerunTitle')"
      :description="t('deliverability.rerunDescription', { domain: domainFqdn ?? '' })"
      @confirm="execute(true)"
    />
  </div>
</template>
