<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

// The manager's flag picker: System, then one entry per locale, the preference checked.
const { t } = useI18n();
const { preference, resolved, options, setPreference, flagFor } = useLocalePreference();

const items = computed<DropdownMenuItem[]>(() =>
  options.value.map((o) => ({
    label: o.name ?? t("layout.system"),
    icon: countryFlagIcon(o.flag),
    type: "checkbox",
    checked: preference.value === o.value,
    onUpdateChecked(checked: boolean) {
      if (checked) void setPreference(o.value);
    },
    onSelect(e: Event) {
      e.preventDefault();
    },
  }))
);
</script>

<template>
  <UDropdownMenu :items="items" :content="{ align: 'end' }">
    <UButton color="neutral" variant="ghost" size="sm" :aria-label="t('app.language')" class="gap-1">
      <CountryFlag :code="flagFor(resolved)" class="size-5" />
      <UIcon name="i-lucide-chevron-down" class="size-4 text-dimmed" />
    </UButton>
  </UDropdownMenu>
</template>
