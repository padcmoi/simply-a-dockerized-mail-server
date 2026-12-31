<script setup lang="ts">
// A password field with the eye button of Nuxt UI's own example.
const model = defineModel<string>({ required: true });
defineProps<{ autocomplete?: string }>();

const shown = ref(false);

const { t } = useI18n();
</script>

<template>
  <UInput
    v-model="model"
    :type="shown ? 'text' : 'password'"
    :autocomplete="autocomplete ?? 'current-password'"
    icon="i-lucide-key-round"
    class="w-full"
    :ui="{ trailing: 'pe-1' }"
  >
    <template #trailing>
      <UButton
        color="neutral"
        variant="link"
        size="sm"
        :icon="shown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        :aria-label="shown ? t('form.hide') : t('form.show')"
        :aria-pressed="shown"
        @click="shown = !shown"
      />
    </template>
  </UInput>
</template>
