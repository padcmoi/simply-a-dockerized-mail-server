<script setup lang="ts">
import logo from "~/assets/naskot-mail-logo.svg";

definePageMeta({ layout: "default" });

const password = ref("");
const presets = ref<Preset[]>([]);
const signIn = ref<Record<Provider, SignInWays> | null>(null);
const plainAllowed = ref(false);
const loading = ref<"start" | "find" | null>(null);

const { t, locale } = useI18n();
const { call } = useExportApi();
const notice = useNotice();
const form = useSavedForm();
const { session, keepJob } = useExportSession();

const preset = computed(() => presets.value.find((entry) => entry.id === form.value.preset) ?? null);
const providerItems = computed(() => [
  ...presets.value.map((entry) => ({ label: entry.name, value: entry.id })),
  { label: t("form.custom"), value: "custom" },
]);
const ways = computed(() => (preset.value?.signIn && signIn.value ? signIn.value[preset.value.signIn] : null));
const signInOn = computed(() => Boolean(ways.value && (ways.value.mailbox || ways.value.organization)));
// Microsoft takes no password over IMAP: with its sign-in on, the password form has no use.
const passwordUseless = computed(() => signInOn.value && preset.value?.signIn === "microsoft");
const known = computed(() => (form.value.known && form.value.known.user === form.value.user.trim() ? form.value.known : null));

function mailbox() {
  const chosen = preset.value;
  const security = chosen ? chosen.security : form.value.security;
  return {
    host: chosen ? chosen.host : form.value.host.trim(),
    port: chosen ? chosen.port : (form.value.port ?? (security === "tls" ? 993 : 143)),
    security,
    insecure: chosen ? false : form.value.insecure,
    user: form.value.user.trim(),
  } satisfies MailboxSettings;
}

async function submit(kind: "start" | "find") {
  const settings = mailbox();
  if (!settings.user || !settings.host || !password.value) {
    notice.problem(t("error.invalid"));
    return;
  }
  loading.value = kind;
  const answer = await call<ExportAnswer>("POST", kind === "start" ? "/api/exports" : "/api/exports/lookup", {
    ...settings,
    password: password.value,
  });
  loading.value = null;
  if (!answer.ok) {
    notice.problem(notice.problemText(answer.error));
    return;
  }
  keepJob(answer.data.export.id, answer.data.token, password.value);
  form.value.known = { user: answer.data.export.source.user, at: answer.data.export.createdAt };
  password.value = "";
  notice.success(answer.data.export.state === "done" || kind === "find" ? t("toast.found") : t("toast.started"));
  await navigateTo("/export");
}

async function signInWith(mode: SignInMode) {
  if (!preset.value?.signIn) return;
  await navigateTo(`/api/oauth/${preset.value.signIn}/start?mode=${mode}`, { external: true });
}

// Back from the provider: the session, or why there is none, rides in the fragment.
function readReturn() {
  const values = new URLSearchParams(window.location.hash.slice(1));
  if (!values.has("session") && !values.has("signin_error")) return false;
  history.replaceState(null, "", window.location.pathname);
  const token = values.get("session");
  if (token) {
    session.value = token;
    return true;
  }
  notice.problem(notice.problemText({ code: values.get("signin_error") ?? "signin_failed", detail: null }));
  return false;
}

onMounted(async () => {
  if (readReturn() || session.value) {
    await navigateTo("/account");
    return;
  }
  const answer = await call<PresetsAnswer>("GET", "/api/presets");
  if (!answer.ok) {
    notice.problem(notice.problemText(answer.error));
    return;
  }
  presets.value = answer.data.presets;
  signIn.value = answer.data.signIn;
  plainAllowed.value = answer.data.plainAllowed;
});
</script>

<template>
  <UCard class="w-full max-w-xl">
    <template #header>
      <div class="flex flex-col items-center text-center">
        <img :src="logo" alt="" width="72" height="72" class="size-16 mb-3" />
        <h1 class="text-lg font-semibold">{{ t("app.title") }}</h1>
        <p class="text-sm text-muted mt-1">{{ t("app.subtitle") }}</p>
      </div>
    </template>

    <form class="space-y-4" @submit.prevent="submit('start')">
      <UFormField :label="t('form.provider')">
        <USelectMenu v-model="form.preset" :items="providerItems" value-key="value" :search-input="false" class="w-full" />
      </UFormField>

      <UAlert
        v-if="preset?.hint && !passwordUseless"
        color="warning"
        variant="subtle"
        icon="i-lucide-info"
        :description="t(`hint.${preset.hint}`)"
      />

      <template v-if="signInOn && ways && preset?.signIn">
        <SignInChoice :provider="preset.signIn" :ways="ways" @pick="signInWith" />
        <USeparator v-if="!passwordUseless" :label="t('form.orPassword')" />
      </template>

      <template v-if="!passwordUseless">
        <ServerFields v-if="form.preset === 'custom'" v-model="form" :plain-allowed="plainAllowed" />

        <UFormField :label="t('form.user')" required>
          <UInput
            v-model="form.user"
            type="email"
            icon="i-lucide-at-sign"
            autocomplete="username"
            placeholder="someone@example.com"
            class="w-full"
          />
        </UFormField>
        <UFormField :label="t('form.password')" required>
          <PasswordInput v-model="password" />
        </UFormField>

        <UAlert color="info" variant="subtle" icon="i-lucide-shield-check" :description="t('form.note')" />
        <UAlert
          v-if="known"
          color="success"
          variant="subtle"
          icon="i-lucide-history"
          :description="t('form.known', { user: known.user, date: formatDate(known.at, locale) })"
        />

        <div class="flex flex-col gap-2 sm:flex-row">
          <UButton type="submit" icon="i-lucide-download" size="lg" :loading="loading === 'start'" :disabled="loading !== null">
            {{ t("form.start") }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-search"
            size="lg"
            :loading="loading === 'find'"
            :disabled="loading !== null"
            @click="submit('find')"
          >
            {{ t("form.find") }}
          </UButton>
        </div>
      </template>
    </form>
  </UCard>
</template>
