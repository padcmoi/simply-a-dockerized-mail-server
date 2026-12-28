<script setup lang="ts">
export type DmarcSection = "overview" | "received" | "sent" | "inbox";

const { active } = defineProps<{ active: DmarcSection }>();

const { t } = useI18n();

const SECTIONS = [
  { section: "overview", to: "/admin/dmarc", icon: "i-lucide-layout-dashboard" },
  { section: "received", to: "/admin/dmarc/received", icon: "i-lucide-inbox" },
  { section: "sent", to: "/admin/dmarc/sent", icon: "i-lucide-send" },
  { section: "inbox", to: "/admin/dmarc/inbox", icon: "i-lucide-mailbox" },
] satisfies { section: DmarcSection; to: string; icon: string }[];

const items = computed(() => SECTIONS.map((item) => ({ ...item, label: t(`dmarc.sections.${item.section}`) })));
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
    <UCard
      v-for="item in items"
      :key="item.section"
      :ui="{ root: item.section === active ? 'ring-2 ring-primary' : 'transition hover:shadow-lg cursor-pointer' }"
      @click="item.section !== active && navigateTo(item.to)"
    >
      <div class="flex items-center gap-3">
        <UIcon :name="item.icon" class="text-xl shrink-0" :class="item.section === active ? 'text-primary' : 'text-muted'" />
        <span class="font-medium truncate min-w-0" :class="item.section === active ? 'text-primary' : ''">{{ item.label }}</span>
      </div>
    </UCard>
  </div>
</template>
