<script setup lang="ts">
definePageMeta({ rootOnly: true });

const route = useRoute();
const { t } = useI18n();

const id = computed(() => Number(route.params.id));

const crumbs = computed(() => [
  { label: t("nav.config"), to: "/admin/config" },
  { label: t("dmarc.title"), to: "/admin/config/dmarc" },
  { label: t("dmarc.sections.received"), to: "/admin/config/dmarc/received" },
]);
</script>

<template>
  <DmarcConfigFrame active="received">
    <DmarcReceivedDetail :id="id" :crumbs="crumbs" />
  </DmarcConfigFrame>
</template>
