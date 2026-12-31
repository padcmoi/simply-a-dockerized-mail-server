<script setup lang="ts">
// One export: where it is, its archive once ready, and what can be done with it.
const emit = defineEmits<{ continue: []; again: []; delete: [] }>();
const props = defineProps<{ job: ExportJob; token: string; busy?: boolean }>();

const { t, locale } = useI18n();
const { problemText } = useNotice();

const progress = computed(() => props.job.progress);
const total = computed(() => Math.max(progress.value.messages, progress.value.messagesDone));
const percent = computed(() =>
  props.job.state === "done" ? 100 : total.value ? (progress.value.messagesDone / total.value) * 100 : 0
);
const badgeColor = computed(() => {
  if (props.job.state === "done") return "success";
  if (props.job.state === "interrupted") return "warning";
  return "info";
});
const badge = computed(() =>
  props.job.state === "queued" && props.job.position
    ? t("job.queuedAt", { position: props.job.position })
    : t(`job.${props.job.state}`)
);
const progressText = computed(() =>
  props.job.state === "building"
    ? t("job.buildingProgress", {
        done: formatCount(progress.value.messagesDone, locale.value),
        total: formatCount(total.value, locale.value),
      })
    : t("job.progress", {
        done: formatCount(progress.value.messagesDone, locale.value),
        total: formatCount(total.value, locale.value),
        bytes: formatBytes(progress.value.bytes, locale.value),
      })
);
const folderText = computed(() =>
  props.job.state === "running" && progress.value.folder
    ? t("job.folder", {
        done: formatCount(Math.min(progress.value.foldersDone + 1, progress.value.folders || 1), locale.value),
        total: formatCount(progress.value.folders, locale.value),
        folder: progress.value.folder,
      })
    : ""
);
const downloadUrl = computed(() => `/api/exports/${props.job.id}/download?token=${encodeURIComponent(props.token)}`);
</script>

<template>
  <UCard :ui="{ body: 'space-y-3' }">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="font-semibold text-highlighted break-all">{{ job.source.user }}</p>
        <p class="text-sm text-muted break-all">{{ job.source.host }}:{{ job.source.port }}</p>
      </div>
      <UBadge :color="badgeColor" variant="subtle" class="shrink-0">{{ badge }}</UBadge>
    </div>

    <template v-if="job.state !== 'done'">
      <UProgress :model-value="percent" :animation="job.state === 'queued' ? 'carousel' : undefined" />
      <p class="text-sm font-medium text-highlighted">{{ progressText }}</p>
      <p v-if="folderText" class="text-sm text-muted break-all">{{ folderText }}</p>
    </template>

    <UAlert
      v-if="job.state === 'interrupted'"
      color="warning"
      variant="subtle"
      icon="i-lucide-pause-circle"
      :description="problemText(job.error)"
    />

    <template v-if="job.state === 'done' && job.archive">
      <p class="text-sm">
        {{
          t("job.archive", {
            messages: formatCount(progress.messagesDone, locale),
            size: formatBytes(job.archive.size, locale),
            date: formatDate(job.finishedAt, locale),
          })
        }}
      </p>
      <p class="text-sm text-muted">{{ t("job.expires", { date: formatDate(job.expiresAt, locale) }) }}</p>
    </template>

    <slot />

    <div class="flex flex-wrap gap-2 pt-1">
      <UButton v-if="job.state === 'done'" :to="downloadUrl" external :download="job.archive?.name" icon="i-lucide-download">
        {{ t("job.download") }}
      </UButton>
      <UButton v-if="job.state === 'interrupted'" icon="i-lucide-play" :loading="busy" @click="emit('continue')">
        {{ t("job.continue") }}
      </UButton>
      <UButton
        v-if="job.state === 'done' || job.state === 'interrupted'"
        color="neutral"
        variant="outline"
        icon="i-lucide-rotate-ccw"
        :disabled="busy"
        @click="emit('again')"
      >
        {{ t("job.again") }}
      </UButton>
      <UButton color="error" variant="outline" icon="i-lucide-trash-2" :disabled="busy" @click="emit('delete')">
        {{ t("job.delete") }}
      </UButton>
    </div>
  </UCard>
</template>
