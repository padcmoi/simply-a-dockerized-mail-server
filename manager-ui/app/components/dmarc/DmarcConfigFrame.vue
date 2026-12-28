<script setup lang="ts">
export type DmarcConfigTab = "settings" | "overview" | "received" | "sent" | "inbox";

const { active } = defineProps<{ active: DmarcConfigTab }>();

const { t } = useI18n();

// The settings first, then the same reports Mail > DMARC reports shows: what is
// being set is read beside its effect, without leaving the configuration.
const TABS = [
  { value: "settings", icon: "i-lucide-sliders-horizontal" },
  { value: "overview", icon: "i-lucide-layout-dashboard" },
  { value: "received", icon: "i-lucide-inbox" },
  { value: "sent", icon: "i-lucide-send" },
  { value: "inbox", icon: "i-lucide-mailbox" },
] satisfies { value: DmarcConfigTab; icon: string }[];

const tabs = computed(() => TABS.map((item) => ({ ...item, label: t(`dmarc.sections.${item.value}`) })));

const tab = computed({
  get: () => active,
  set: (value: string) => {
    navigateTo(value === "settings" ? "/admin/config/dmarc" : `/admin/config/dmarc/${value}`);
  },
});
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold>
      <UAlert
        icon="i-lucide-mail-search"
        color="neutral"
        variant="subtle"
        :title="t('dmarc.title')"
        :description="t('dmarc.subtitle')"
      />
    </PageFold>

    <UButton icon="i-lucide-arrow-left" color="neutral" variant="ghost" to="/admin/config" size="sm">
      {{ t("config.backToConfig") }}
    </UButton>

    <UTabs
      v-model="tab"
      :items="tabs"
      :content="false"
      class="w-full"
      :ui="{ list: 'w-full', trigger: 'grow min-w-0', label: 'truncate max-sm:sr-only' }"
    />

    <slot />
  </div>
</template>
