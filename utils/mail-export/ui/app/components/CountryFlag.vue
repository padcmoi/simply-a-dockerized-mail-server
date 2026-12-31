<script setup lang="ts">
// A country flag as an SVG icon; empty or unknown falls back to the neutral globe.
const props = defineProps<{ code?: string | null }>();

const icon = computed(() => countryFlagIcon(props.code ?? ""));
</script>

<template>
  <UIcon :name="icon" class="shrink-0" />
</template>
