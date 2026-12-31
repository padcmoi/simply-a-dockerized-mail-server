<script setup lang="ts">
const { t } = useI18n();
const { call } = useApi();

const {
  data: overview,
  status,
  refresh,
} = useAsyncData("dmarc-overview", () => call<DmarcOverview>("/dmarc/overview"), {
  server: false,
  watch: [useDataRefresh().tick],
});
</script>

<template>
  <UAlert
    v-if="status === 'error'"
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    :title="t('dmarc.loadFailed')"
  />

  <div v-else-if="!overview" class="space-y-4">
    <div class="flex flex-wrap gap-4">
      <USkeleton v-for="tile in 6" :key="tile" class="h-24 grow basis-64" />
    </div>
    <USkeleton class="h-24 w-full" />
    <USkeleton class="h-64 w-full" />
  </div>

  <div v-else class="space-y-6 min-w-0">
    <DmarcOverviewStats :overview="overview" @changed="refresh" />
    <DmarcDomainsCard :domains="overview.domains" />
  </div>
</template>
