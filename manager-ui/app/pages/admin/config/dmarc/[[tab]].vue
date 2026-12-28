<script setup lang="ts">
definePageMeta({
  rootOnly: true,
  key: "admin-config-dmarc",
  validate: (route) => {
    const raw = route.params.tab;
    const tab = Array.isArray(raw) ? raw[0] : raw;
    return !tab || tab === "received" || tab === "sent" || tab === "inbox" || tab === "settings";
  },
});

const { t } = useI18n();
const route = useRoute();
const { set: setBreadcrumb } = useBreadcrumb();

const tab = computed(() => {
  const raw = route.params.tab;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "received" || value === "sent" || value === "inbox" || value === "settings" ? value : "overview";
});

watch(
  tab,
  (value) => {
    setBreadcrumb([
      { label: t("nav.config"), to: "/admin/config" },
      ...(value === "overview"
        ? [{ label: t("dmarc.title") }]
        : [{ label: t("dmarc.title"), to: "/admin/config/dmarc" }, { label: t(`dmarc.sections.${value}`) }]),
    ]);
  },
  { immediate: true }
);
</script>

<template>
  <DmarcConfigFrame :active="tab">
    <DmarcReceivedPanel v-if="tab === 'received'" />
    <DmarcSentPanel v-else-if="tab === 'sent'" />
    <DmarcInboxPanel v-else-if="tab === 'inbox'" />
    <DmarcSettingsPanel v-else-if="tab === 'settings'" />
    <DmarcOverviewPanel v-else />
  </DmarcConfigFrame>
</template>
