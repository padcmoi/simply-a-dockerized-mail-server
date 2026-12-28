<script setup lang="ts">
definePageMeta({
  requiredGlobal: [
    { resource: "dmarc", action: "access" },
    { resource: "dmarc", action: "view-dmarc-reports" },
  ],
});

const { t } = useI18n();
const { set: setBreadcrumb } = useBreadcrumb();

setBreadcrumb([{ label: t("nav.dmarc") }]);
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold class="space-y-6">
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-mail-search"
        :title="t('dmarc.title')"
        :description="t('dmarc.subtitle')"
      />

      <DmarcSections active="overview" />
    </PageFold>

    <DmarcOverviewPanel />
  </div>
</template>
