<script setup lang="ts">
definePageMeta({
  requiredGlobal: [
    { resource: "dmarc", action: "access" },
    { resource: "dmarc", action: "view-dmarc-reports" },
  ],
});

const route = useRoute();
const { t } = useI18n();

const id = computed(() => Number(route.params.id));

const crumbs = computed(() => [
  { label: t("nav.dmarc"), to: "/admin/dmarc" },
  { label: t("dmarc.sections.received"), to: "/admin/dmarc/received" },
]);
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold>
      <DmarcSections active="received" />
    </PageFold>

    <DmarcReceivedDetail :id="id" :crumbs="crumbs" />
  </div>
</template>
