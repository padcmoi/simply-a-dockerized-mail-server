<script setup lang="ts">
const emit = defineEmits<{ close: [boolean] }>();
defineProps<{ title: string; color: "primary" | "error" }>();

const { t } = useI18n();
</script>

<template>
  <UModal :title="title" :close="false" :dismissible="false">
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" @click="emit('close', false)">{{ t("confirm.cancel") }}</UButton>
        <UButton :color="color" @click="emit('close', true)">{{ t("confirm.confirm") }}</UButton>
      </div>
    </template>
  </UModal>
</template>
