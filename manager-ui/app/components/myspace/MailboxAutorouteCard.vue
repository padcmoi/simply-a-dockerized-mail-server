<script setup lang="ts">
const emit = defineEmits<{ toggle: [name: string, enabled: boolean]; disableAll: [] }>();

const { folders, ruleCounts } = defineProps<{
  folders: AutorouteFolder[];
  // AUTOROUTER rules per folder: switching one off deletes them.
  ruleCounts: Record<string, number>;
  loading: boolean;
  loadFailed: boolean;
  saving: boolean;
}>();

const { t } = useI18n();

// The folder whose switch-off, rules included, waits for a confirmation.
const pendingOff = ref<{ name: string; count: number } | null>(null);
const disableAllOpen = ref(false);
const search = ref("");
const confirmOpen = computed({
  get: () => pendingOff.value !== null,
  set: (open: boolean) => {
    if (!open) pendingOff.value = null;
  },
});

function flip(name: string, enabled: boolean) {
  const count = ruleCounts[name] ?? 0;
  if (!enabled && count > 0) {
    pendingOff.value = { name, count };
    return;
  }
  emit("toggle", name, enabled);
}

function confirmOff() {
  if (pendingOff.value) emit("toggle", pendingOff.value.name, false);
  pendingOff.value = null;
}

const totalRules = computed(() => Object.values(ruleCounts).reduce((sum, count) => sum + count, 0));
const anythingToDisable = computed(() => totalRules.value > 0 || folders.some((folder) => folder.enabled));

// Case and accents ignored, so "assur" finds "Assurance" and "ecole" finds "École".
function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const visibleFolders = computed(() => {
  const term = fold(search.value.trim());
  return term ? folders.filter((folder) => fold(folder.name).includes(term)) : folders;
});

function openDisableAll() {
  disableAllOpen.value = true;
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 class="font-semibold flex items-center gap-1.5">
          <UIcon name="i-lucide-route" class="size-4 text-muted" />
          {{ t("myspace.autoroute.title") }}
        </h2>
        <div class="flex items-center gap-3 shrink-0">
          <AutosaveState :saving="saving" />
          <UButton
            color="error"
            variant="soft"
            size="sm"
            icon="i-lucide-eraser"
            :disabled="loading || loadFailed || !anythingToDisable"
            :aria-label="t('myspace.autoroute.disableAll')"
            @click="openDisableAll"
          >
            <span class="max-sm:sr-only">{{ t("myspace.autoroute.disableAll") }}</span>
          </UButton>
        </div>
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

      <template v-else>
        <UInput
          v-model="search"
          icon="i-lucide-search"
          :placeholder="t('myspace.autoroute.search')"
          :aria-label="t('myspace.autoroute.search')"
          class="w-full sm:w-80"
        />

        <p v-if="visibleFolders.length === 0" class="text-sm text-dimmed">
          {{ t("myspace.autoroute.noMatch", { term: search.trim() }) }}
        </p>

        <ul v-else class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          <li
            v-for="folder in visibleFolders"
            :key="folder.name"
            class="flex items-center justify-between gap-3 rounded-md border border-default px-3 py-2 min-w-0"
          >
            <span class="flex items-center gap-2 min-w-0">
              <UIcon :name="folder.enabled ? 'i-lucide-folder-check' : 'i-lucide-folder'" class="size-4 text-muted shrink-0" />
              <TruncatedText :text="folder.name" :limit="40" />
              <UTooltip
                v-if="ruleCounts[folder.name]"
                :text="t('myspace.autoroute.ruleCount', { count: ruleCounts[folder.name] ?? 0 })"
              >
                <UBadge color="neutral" variant="subtle" size="sm" class="shrink-0">{{ ruleCounts[folder.name] }}</UBadge>
              </UTooltip>
            </span>
            <USwitch
              :model-value="folder.enabled"
              :aria-label="folder.name"
              @update:model-value="(value: boolean) => flip(folder.name, value)"
            />
          </li>
        </ul>
      </template>
    </div>

    <ConfirmModal
      v-model:open="confirmOpen"
      :title="t('myspace.autoroute.disableTitle', { folder: pendingOff?.name ?? '' })"
      :description="t('myspace.autoroute.disableConfirm', { folder: pendingOff?.name ?? '', count: pendingOff?.count ?? 0 })"
      @confirm="confirmOff"
    />

    <ConfirmModal
      v-model:open="disableAllOpen"
      :title="t('myspace.autoroute.disableAllTitle')"
      :description="t('myspace.autoroute.disableAllConfirm', { count: totalRules })"
      @confirm="emit('disableAll')"
    />
  </UCard>
</template>
