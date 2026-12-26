<script setup lang="ts">
// Read-only sign that a row is protected, for lists whose reader cannot change
// the protection (ProtectionToggle is the one that can).
const { t } = useI18n();
</script>

<template>
  <FullTooltip :text="t('protection.protected')">
    <UIcon name="i-lucide-shield-check" class="size-4 text-success shrink-0" :aria-label="t('protection.protected')" />
  </FullTooltip>
</template>
