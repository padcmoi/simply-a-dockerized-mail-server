<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

// System, light or dark, as the manager's account menu offers them. System
// follows the device and is the default.
const { t } = useI18n();
const colorMode = useColorMode();

const choices = [
  { value: "system", icon: "i-lucide-monitor" },
  { value: "light", icon: "i-lucide-sun" },
  { value: "dark", icon: "i-lucide-moon" },
] satisfies { value: "system" | "light" | "dark"; icon: string }[];

const items = computed<DropdownMenuItem[]>(() =>
  choices.map((choice) => ({
    label: t(`layout.${choice.value}`),
    icon: choice.icon,
    type: "checkbox",
    checked: colorMode.preference === choice.value,
    onUpdateChecked(checked: boolean) {
      if (checked) colorMode.preference = choice.value;
    },
    onSelect(e: Event) {
      e.preventDefault();
    },
  }))
);
</script>

<template>
  <UDropdownMenu :items="items" :content="{ align: 'end' }">
    <UButton
      :icon="colorMode.value === 'dark' ? 'i-lucide-moon' : 'i-lucide-sun'"
      color="neutral"
      variant="ghost"
      square
      :aria-label="t('app.theme')"
    />
  </UDropdownMenu>
</template>
