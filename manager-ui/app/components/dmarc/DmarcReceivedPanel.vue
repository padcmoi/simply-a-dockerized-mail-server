<script setup lang="ts">
const route = useRoute();

const domain = ref(typeof route.query.domain === "string" ? route.query.domain : "");

const { items, total, loading, hasLoadedOnce, page, limit, search, searchBy, sortBy, sortDir } =
  usePaginatedList<DmarcIncomingReport>("dmarc-received", "/dmarc/incoming", "periodBegin", [domain], () => ({
    ...(domain.value ? { domain: domain.value } : {}),
  }));

const { hosted: domains } = useDmarcDomains();

watch(domain, () => {
  page.value = 1;
});
</script>

<template>
  <ListSkeleton v-if="!hasLoadedOnce" :columns="6" />

  <DmarcReceivedTable
    v-else
    v-model:page="page"
    v-model:page-size="limit"
    v-model:search="search"
    v-model:search-by="searchBy"
    v-model:sort-key="sortBy"
    v-model:sort-direction="sortDir"
    v-model:domain="domain"
    :rows="items"
    :total="total"
    :loading="loading"
    :domains="domains"
  />
</template>
