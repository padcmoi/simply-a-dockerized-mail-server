<script setup lang="ts">
const status = ref("");
const domain = ref("");
const { hosted: domains } = useDmarcDomains();

const { items, total, loading, hasLoadedOnce, page, limit, search, searchBy, sortBy, sortDir } =
  usePaginatedList<DmarcInboxMessage>("dmarc-inbox", "/dmarc/inbox", "scannedAt", [status], () => ({
    ...(status.value ? { status: status.value } : {}),
  }));

watch([status, domain], () => {
  page.value = 1;
});
</script>

<template>
  <ListSkeleton v-if="!hasLoadedOnce" :columns="6" />

  <DmarcInboxTable
    v-else
    v-model:page="page"
    v-model:page-size="limit"
    v-model:search="search"
    v-model:search-by="searchBy"
    v-model:sort-key="sortBy"
    v-model:sort-direction="sortDir"
    v-model:status="status"
    v-model:domain="domain"
    :domains="domains"
    :rows="items"
    :total="total"
    :loading="loading"
  />
</template>
