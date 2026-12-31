<script setup lang="ts">
// The IMAP server typed by hand, for a provider the list does not offer.
const form = defineModel<SavedForm>({ required: true });
const props = defineProps<{ plainAllowed: boolean }>();

const { t } = useI18n();

const securities = computed(() =>
  (["tls", "starttls", "none"] satisfies Security[])
    .filter((value) => value !== "none" || props.plainAllowed)
    .map((value) => ({ label: t(`security.${value}`), value }))
);
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <UFormField :label="t('form.host')" required class="sm:col-span-2">
      <UInput v-model="form.host" icon="i-lucide-server" placeholder="imap.example.com" autocomplete="off" class="w-full" />
    </UFormField>
    <UFormField :label="t('form.port')">
      <UInputNumber
        v-model="form.port"
        :min="1"
        :max="65535"
        :placeholder="form.security === 'tls' ? '993' : '143'"
        :format-options="{ useGrouping: false }"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('form.security')">
      <USelect v-model="form.security" :items="securities" class="w-full" />
    </UFormField>
    <UCheckbox v-model="form.insecure" :label="t('form.insecure')" class="sm:col-span-2" />
  </div>
</template>
