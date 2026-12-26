<script setup lang="ts">
const { rules } = defineProps<{
  rules: AutorouteRule[];
  loading: boolean;
}>();

const { t } = useI18n();

function statusOf(rule: AutorouteRule) {
  if (rule.disabled) return t("myspace.autoroute.disabled");
  if (!rule.folderEnabled) return t("myspace.autoroute.folderOff");
  return t("myspace.autoroute.active");
}

const columns = computed<DataTableColumn<AutorouteRule>[]>(() => [
  { key: "sender", label: t("myspace.autoroute.sender"), value: (row) => row.sender, primary: true },
  { key: "folder", label: t("myspace.autoroute.folder"), value: (row) => row.folder },
  { key: "status", label: t("myspace.autoroute.status"), value: statusOf },
]);
</script>

<template>
  <section class="space-y-4">
    <div class="space-y-1">
      <div class="flex items-center gap-2">
        <h2 class="font-semibold">{{ t("myspace.autoroute.rulesTitle") }}</h2>
        <UBadge v-if="!loading" color="neutral" variant="subtle">{{ rules.length }}</UBadge>
      </div>
      <p class="text-sm text-muted">{{ t("myspace.autoroute.rulesHint") }}</p>
    </div>

    <ListSkeleton v-if="loading" :columns="3" />

    <DataTable
      v-else
      table-id="my-space-autoroute-rules"
      :data="rules"
      :columns="columns"
      :loading="loading"
      :row-key="(row: AutorouteRule) => `${row.sender} ${row.folder}`"
      sort-key="sender"
      sort-direction="asc"
      :empty-label="t('myspace.autoroute.rulesEmpty')"
    >
      <template #sender="{ row }">
        <div class="min-w-0">
          <FullTooltip :text="row.sender">
            <span class="font-medium">{{ truncateChars(row.sender, 44) }}</span>
          </FullTooltip>
          <p v-if="row.condition" class="text-xs text-muted font-mono break-all">{{ row.condition }}</p>
        </div>
      </template>

      <template #folder="{ row }">
        <FullTooltip :text="row.folder">
          <span class="text-muted inline-flex items-center gap-1">
            <UIcon name="i-lucide-folder" class="size-3.5 shrink-0" />
            {{ truncateChars(row.folder, 40) }}
          </span>
        </FullTooltip>
      </template>

      <template #status="{ row }">
        <div class="flex flex-wrap items-center gap-1.5">
          <UBadge v-if="row.disabled" color="neutral" variant="subtle">{{ t("myspace.autoroute.disabled") }}</UBadge>
          <UTooltip v-else-if="!row.folderEnabled" :text="t('myspace.autoroute.folderOffHint')">
            <UBadge color="warning" variant="subtle">{{ t("myspace.autoroute.folderOff") }}</UBadge>
          </UTooltip>
          <UBadge v-else color="success" variant="subtle">{{ t("myspace.autoroute.active") }}</UBadge>
          <UBadge v-if="row.condition" color="info" variant="subtle">{{ t("myspace.autoroute.rewritten") }}</UBadge>
        </div>
      </template>
    </DataTable>
  </section>
</template>
