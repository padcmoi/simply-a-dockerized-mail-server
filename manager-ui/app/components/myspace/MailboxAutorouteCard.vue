<script setup lang="ts">
const emit = defineEmits<{ toggle: [name: string, enabled: boolean] }>();

const { folders } = defineProps<{
  folders: AutorouteFolder[];
  loading: boolean;
  loadFailed: boolean;
  saving: boolean;
}>();

const { t } = useI18n();
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between gap-4">
        <h2 class="font-semibold flex items-center gap-1.5">
          <UIcon name="i-lucide-route" class="size-4 text-muted" />
          {{ t("myspace.autoroute.title") }}
        </h2>
        <AutosaveState :saving="saving" />
      </div>
    </template>

    <div class="space-y-4">
      <p class="text-sm text-muted">{{ t("myspace.autoroute.hint") }}</p>

      <USkeleton v-if="loading" class="h-16 w-full" />

      <UAlert
        v-else-if="loadFailed"
        color="error"
        variant="subtle"
        icon="i-lucide-triangle-alert"
        :title="t('myspace.autoroute.loadFailed')"
      />

      <p v-else-if="folders.length === 0" class="text-sm text-dimmed">{{ t("myspace.autoroute.empty") }}</p>

      <ul v-else class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
        <li
          v-for="folder in folders"
          :key="folder.name"
          class="flex items-center justify-between gap-3 rounded-md border border-default px-3 py-2 min-w-0"
        >
          <span class="flex items-center gap-2 min-w-0">
            <UIcon :name="folder.enabled ? 'i-lucide-folder-check' : 'i-lucide-folder'" class="size-4 text-muted shrink-0" />
            <TruncatedText :text="folder.name" :limit="40" />
          </span>
          <USwitch
            :model-value="folder.enabled"
            :aria-label="folder.name"
            @update:model-value="(value: boolean) => emit('toggle', folder.name, value)"
          />
        </li>
      </ul>
    </div>
  </UCard>
</template>
