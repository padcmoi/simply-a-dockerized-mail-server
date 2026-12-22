<script setup lang="ts">
definePageMeta({ rootOnly: true });

const { t } = useI18n();
const { set: setBreadcrumb } = useBreadcrumb();

setBreadcrumb([{ label: t("nav.backups") }]);

const { overview, files, loaded, failed, downloading, retrieving, uninstalling, load, download, retrieve, uninstall } =
  useBackups();
await useAsyncData("backups-overview", () => load(), { server: false });

const confirmUninstall = ref(false);

watch(useDataRefresh().tick, load);
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold>
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-database-backup"
        :title="t('backups.title')"
        :description="t('backups.subtitle')"
      />
    </PageFold>

    <UAlert v-if="failed" color="error" variant="subtle" icon="i-lucide-triangle-alert" :title="t('backups.loadFailed')" />

    <template v-else-if="!loaded || !overview">
      <div class="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <USkeleton v-for="card in 3" :key="card" class="h-40 w-full" />
      </div>
      <USkeleton class="h-48 w-full" />
    </template>

    <template v-else>
      <template v-if="!overview.configured">
        <BackupRequestStatus
          v-if="overview.pending || overview.lastRequest?.action !== 'configure'"
          :pending="overview.pending"
          :action="overview.pendingAction"
          :status="overview.lastRequest"
        />
        <UAlert
          v-if="!overview.pending"
          color="info"
          variant="subtle"
          icon="i-lucide-info"
          :title="t('backups.notConfigured')"
          :description="t(overview.listening ? 'backups.installableHint' : 'backups.notConfiguredHint')"
          :actions="
            overview.listening
              ? [{ label: t('backups.install'), icon: 'i-lucide-power', color: 'primary', to: '/admin/backups/config' }]
              : []
          "
        />
      </template>

      <template v-else>
        <BackupRequestStatus
          v-if="overview.pending"
          :pending="overview.pending"
          :action="overview.pendingAction"
          :status="overview.lastRequest"
        />
        <BackupSummary :overview="overview" :uninstalling="uninstalling" @uninstall="confirmUninstall = true" />

        <UCard>
          <template #header>
            <h2 class="font-semibold">{{ t("backups.runs.title") }}</h2>
          </template>
          <BackupRunsTable />
        </UCard>
      </template>

      <UCard v-if="overview.configured || files.length">
        <template #header>
          <h2 class="font-semibold">{{ t("backups.files.title") }}</h2>
        </template>
        <BackupFilesTable
          :files="files"
          :downloading="downloading"
          :retrieving="retrieving"
          :configured="overview.configured"
          :project-readable="overview.projectReadable"
          @download="download"
          @retrieve="retrieve"
        />
      </UCard>
    </template>

    <ConfirmModal
      v-model:open="confirmUninstall"
      type="warning"
      :title="t('backups.uninstall.confirmTitle')"
      :description="t('backups.uninstall.confirmHint')"
      @confirm="uninstall"
    />
  </div>
</template>
