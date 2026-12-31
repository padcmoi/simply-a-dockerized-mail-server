<script setup lang="ts">
// Signed in through Microsoft or Google: the exports of the account, and for an
// administrator the mailboxes of the organization to pick from.
definePageMeta({ layout: "default" });

const account = ref<AccountAnswer | null>(null);
const mailboxes = ref<Mailbox[]>([]);
const selected = ref<string[]>([]);
const more = ref("");
const listing = ref(false);
const busy = ref(false);

const { t } = useI18n();
const { call } = useExportApi();
const notice = useNotice();
const { confirm } = useConfirm();
const { session } = useExportSession();
let timer: ReturnType<typeof setTimeout> | undefined;

const info = computed(() => account.value?.account ?? null);
const kindLabel = computed(() => {
  if (!info.value) return "";
  const kind = t(`account.${info.value.kind}`);
  return info.value.mode === "organization" && info.value.kind === "microsoft" ? t("account.organization", { kind }) : kind;
});
const exportsList = computed(() => account.value?.exports ?? []);
const ownMissing = computed(
  () =>
    info.value?.mode === "mailbox" &&
    !exportsList.value.some((job) => job.source.user.toLowerCase() === info.value?.email.toLowerCase())
);

function schedule() {
  clearTimeout(timer);
  if (exportsList.value.some((job) => ["queued", "running", "building"].includes(job.state))) timer = setTimeout(refresh, 3000);
}

function adopt(next: AccountAnswer) {
  const before = new Map(exportsList.value.map((job) => [job.id, job.state]));
  for (const job of next.exports) {
    const was = before.get(job.id);
    if (was && was !== "done" && job.state === "done")
      notice.success(t("toast.about", { user: job.source.user, text: t("toast.done") }));
    if (was && was !== "interrupted" && job.state === "interrupted") {
      notice.problem(t("toast.about", { user: job.source.user, text: notice.problemText(job.error) }));
    }
  }
  account.value = next;
  schedule();
}

function leave() {
  clearTimeout(timer);
  session.value = null;
  void navigateTo("/");
}

async function refresh() {
  const answer = await call<AccountAnswer>("GET", "/api/session", undefined, session.value);
  if (!answer.ok) {
    if (answer.error.code === "network") return schedule();
    notice.problem(notice.problemText(answer.error));
    return leave();
  }
  adopt(answer.data);
}

async function listMailboxes() {
  listing.value = true;
  const answer = await call<MailboxesAnswer>("POST", "/api/session/mailboxes", {}, session.value);
  listing.value = false;
  if (!answer.ok) {
    notice.problem(notice.problemText(answer.error));
    if (answer.error.code === "session") leave();
    return;
  }
  mailboxes.value = answer.data.mailboxes;
  selected.value = answer.data.mailboxes.filter((mailbox) => mailbox.access === true).map((mailbox) => mailbox.address);
}

async function start(addresses: string[], again: boolean) {
  if (!addresses.length) return notice.problem(t("toast.nothingTicked"));
  busy.value = true;
  const answer = await call<AccountAnswer>("POST", "/api/session/exports", { mailboxes: addresses, again }, session.value);
  busy.value = false;
  if (!answer.ok) {
    notice.problem(notice.problemText(answer.error));
    if (answer.error.code === "session") leave();
    return;
  }
  const failures = answer.data.errors ?? [];
  for (const failure of failures)
    notice.problem(t("toast.about", { user: failure.address, text: notice.problemText(failure.error) }));
  const started = addresses.length - failures.length;
  if (started > 0) notice.success(started > 1 ? t("toast.startedMany", { count: started }) : t("toast.started"));
  more.value = "";
  adopt(answer.data);
}

function picked() {
  const typed = more.value
    .split(/[\s,;]+/)
    .map((value) => value.trim())
    .filter(Boolean);
  return [...new Set([...selected.value, ...typed])];
}

async function again(job: ExportJob) {
  if (await confirm(t("job.confirmAgain"))) await start([job.source.user], true);
}

async function remove(job: ExportJob) {
  if (!(await confirm(t("job.confirmDelete"), "error"))) return;
  busy.value = true;
  const answer = await call("DELETE", `/api/exports/${job.id}`, undefined, session.value);
  busy.value = false;
  if (!answer.ok) return notice.problem(notice.problemText(answer.error));
  notice.success(t("toast.deleted"));
  await refresh();
}

async function signOut() {
  await call("DELETE", "/api/session", undefined, session.value);
  notice.success(t("toast.signedOut"));
  leave();
}

onMounted(async () => {
  await nextTick();
  if (!session.value) return navigateTo("/");
  const fresh = !account.value;
  await refresh();
  if (fresh && info.value) notice.success(t("toast.signedIn", { email: info.value.email }));
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="w-full max-w-2xl space-y-4">
    <UCard v-if="info">
      <template #header>
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h1 class="text-lg font-semibold break-all">{{ info.email }}</h1>
            <p class="text-sm text-muted">{{ kindLabel }}</p>
          </div>
          <UButton color="neutral" variant="outline" icon="i-lucide-log-out" class="shrink-0" @click="signOut">
            {{ t("account.signOut") }}
          </UButton>
        </div>
      </template>

      <div v-if="info.mode === 'organization'" class="space-y-4">
        <div>
          <h2 class="font-semibold text-highlighted">{{ t("account.mailboxes") }}</h2>
          <p class="text-sm text-muted">{{ t("account.mailboxesLead") }}</p>
        </div>
        <UButton color="neutral" variant="outline" icon="i-lucide-list-checks" :loading="listing" @click="listMailboxes">
          {{ t("account.list") }}
        </UButton>
        <UAlert v-if="listing" color="info" variant="subtle" icon="i-lucide-loader" :description="t('account.listing')" />
        <MailboxPicker v-if="mailboxes.length" v-model="selected" :mailboxes="mailboxes" :show-help="info.kind === 'microsoft'" />
        <UFormField v-if="info.kind === 'microsoft'" :label="t('account.more')">
          <UTextarea v-model="more" :rows="3" autoresize :placeholder="t('account.morePlaceholder')" class="w-full" />
        </UFormField>
        <UButton icon="i-lucide-download" :loading="busy" @click="start(picked(), false)">{{
          t("account.exportSelected")
        }}</UButton>
      </div>

      <UButton v-else-if="ownMissing" icon="i-lucide-download" :loading="busy" @click="start([info.email], false)">
        {{ t("account.exportOwn") }}
      </UButton>
    </UCard>
    <USkeleton v-else class="h-40 w-full" />

    <h2 class="font-semibold text-highlighted">{{ t("account.exports") }}</h2>
    <p v-if="info && !exportsList.length" class="text-sm text-muted">{{ t("account.none") }}</p>
    <ExportCard
      v-for="job in exportsList"
      :key="job.id"
      :job="job"
      :token="session ?? ''"
      :busy="busy"
      @continue="start([job.source.user], false)"
      @again="again(job)"
      @delete="remove(job)"
    />
  </div>
</template>
