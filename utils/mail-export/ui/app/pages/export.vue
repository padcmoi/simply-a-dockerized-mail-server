<script setup lang="ts">
// A password export of this tab, followed until its archive is ready.
definePageMeta({ layout: "default" });

const current = ref<ExportJob | null>(null);
const typed = ref("");
const busy = ref(false);

const { t } = useI18n();
const { call } = useExportApi();
const notice = useNotice();
const { confirm } = useConfirm();
const { job: stored, secret, keepJob, forgetJob } = useExportSession();
let timer: ReturnType<typeof setTimeout> | undefined;

const askPassword = computed(() => !secret.value && (current.value?.state === "interrupted" || current.value?.state === "done"));

function schedule() {
  clearTimeout(timer);
  if (current.value && ["queued", "running", "building"].includes(current.value.state)) timer = setTimeout(refresh, 3000);
}

async function refresh() {
  if (!stored.value) return;
  const answer = await call<{ export: ExportJob }>("GET", `/api/exports/${stored.value.id}`, undefined, stored.value.token);
  if (!answer.ok) {
    if (answer.error.code === "network") return schedule();
    notice.problem(notice.problemText(answer.error));
    return back();
  }
  const was = current.value?.state;
  current.value = answer.data.export;
  if (was && was !== "done" && current.value.state === "done") notice.success(t("toast.done"));
  if (was && was !== "interrupted" && current.value.state === "interrupted")
    notice.problem(notice.problemText(current.value.error));
  schedule();
}

async function restart(again: boolean) {
  if (!current.value) return;
  if (again && !(await confirm(t("job.confirmAgain")))) return;
  const password = typed.value || secret.value;
  if (!password) return notice.problem(t("toast.password"));
  busy.value = true;
  const answer = await call<ExportAnswer>("POST", "/api/exports", { ...current.value.source, password, again });
  busy.value = false;
  if (!answer.ok) return notice.problem(notice.problemText(answer.error));
  keepJob(answer.data.export.id, answer.data.token, password);
  typed.value = "";
  current.value = answer.data.export;
  notice.success(t("toast.started"));
  schedule();
}

async function remove() {
  if (!current.value || !stored.value || !(await confirm(t("job.confirmDelete"), "error"))) return;
  busy.value = true;
  const answer = await call("DELETE", `/api/exports/${current.value.id}`, undefined, stored.value.token);
  busy.value = false;
  if (!answer.ok) return notice.problem(notice.problemText(answer.error));
  notice.success(t("toast.deleted"));
  back();
}

function back() {
  clearTimeout(timer);
  forgetJob();
  void navigateTo("/");
}

onMounted(async () => {
  await nextTick();
  if (!stored.value) return navigateTo("/");
  await refresh();
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="w-full max-w-xl space-y-3">
    <ExportCard
      v-if="current && stored"
      :job="current"
      :token="stored.token"
      :busy="busy"
      @continue="restart(false)"
      @again="restart(true)"
      @delete="remove"
    >
      <UFormField v-if="askPassword" :label="t('job.password')">
        <PasswordInput v-model="typed" />
      </UFormField>
    </ExportCard>
    <USkeleton v-else class="h-48 w-full" />
    <UButton color="neutral" variant="link" icon="i-lucide-arrow-left" @click="back">{{ t("job.back") }}</UButton>
  </div>
</template>
