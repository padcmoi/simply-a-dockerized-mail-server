<script setup lang="ts">
type EditTab = "general" | "owner" | "validity" | "password" | "autoroute";

definePageMeta({
  requiredDomain: [
    { resource: "recipients", action: "access" },
    { resource: "recipients", action: "edit-recipient" },
  ],
  // One instance for every tab of a recipient: what was read and typed survives
  // a change of tab.
  key: (route) => `admin-recipient-edit-${String(route.params.domain)}-${String(route.params.id)}`,
  validate: (route) => {
    const raw = route.params.tab;
    const tab = Array.isArray(raw) ? raw[0] : raw;
    return !tab || ["owner", "validity", "password", "autoroute"].includes(tab);
  },
});

const { t } = useI18n();
const route = useRoute();
const { domainId, domainFqdn } = useCurrentDomain();
const { set: setBreadcrumb } = useBreadcrumb();
const { formatDateTime } = useDateTime();

const {
  PASSWORD_MIN,
  recipient,
  loading,
  saving,
  changingPassword,
  savingValidity,
  form,
  listPath,
  isReserved,
  canAssignOwner,
  canUnassignOwner,
  floorMb,
  maxQuotaMb,
  sliderMax,
  quotaUnderLimit,
  quotaOverLimit,
  passwordTooShort,
  canChangePassword,
  canSaveValidity,
  formInvalid,
  load,
  save,
  changePassword,
  saveValidity,
} = useRecipientEdit();

const {
  folders: autorouteFolders,
  rules: autorouteRules,
  ruleCounts: autorouteRuleCounts,
  loading: autorouteLoading,
  loadFailed: autorouteLoadFailed,
  saving: autorouteSaving,
  toggle: toggleAutoroute,
  disableAll: disableAllAutoroute,
} = useMailboxAutoroute(
  () => (domainId.value ? `/domains/${domainId.value}/recipients/${String(route.params.id)}/autoroute` : null),
  () => `recipient-autoroute:${String(route.params.id)}`
);

const editPath = computed(() => `/admin/domains/${domainFqdn.value}/recipients/${String(route.params.id)}/edit`);

// postmaster@ and dmarc_reports@ are managed automatically: only their general
// tab is offered, and the owner tab needs an owner to show or a right to set one.
const tabs = computed(() => {
  const shown: { value: EditTab; label: string; icon: string }[] = [
    { value: "general", label: t("recipients.editPage.tabs.general"), icon: "i-lucide-settings" },
  ];
  if (!recipient.value || isReserved.value) return shown;
  if (domainId.value && (recipient.value.ownerEmail || canAssignOwner.value || canUnassignOwner.value)) {
    shown.push({ value: "owner", label: t("recipients.editPage.tabs.owner"), icon: "i-lucide-user" });
  }
  shown.push(
    { value: "validity", label: t("recipients.editPage.tabs.validity"), icon: "i-lucide-calendar-range" },
    { value: "password", label: t("recipients.editPage.tabs.password"), icon: "i-lucide-key-round" },
    { value: "autoroute", label: t("recipients.editPage.tabs.autoroute"), icon: "i-lucide-route" }
  );
  return shown;
});

const tab = computed({
  get: () => {
    const raw = route.params.tab;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return tabs.value.find((item) => item.value === value)?.value ?? "general";
  },
  set: (value: string) => {
    navigateTo(value === "general" ? editPath.value : `${editPath.value}/${value}`);
  },
});

watchEffect(() => {
  setBreadcrumb([
    { label: t("nav.domains"), to: "/admin/domains" },
    { label: domainFqdn.value, to: `/admin/domains/${domainFqdn.value}` },
    { label: t("nav.recipients"), to: listPath.value },
    { label: recipient.value?.email ?? "..." },
    { label: t("recipients.editPage.button") },
  ]);
});
</script>

<template>
  <div class="p-4 sm:p-6 xl:p-8 space-y-6 min-w-0">
    <PageFold>
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        :title="t('recipients.alertTitle')"
        :description="t('recipients.alertDescription')"
      />
    </PageFold>

    <UButton icon="i-lucide-arrow-left" color="neutral" variant="ghost" :to="listPath" size="sm">
      {{ t("recipients.backToList") }}
    </UButton>

    <div class="min-w-0">
      <h2 class="font-semibold truncate">
        {{ recipient ? t("recipients.editPage.title", { email: recipient.email }) : t("recipients.editPage.button") }}
      </h2>
      <USkeleton v-if="loading" class="h-4 w-48 mt-1" />
      <p v-else-if="recipient" class="text-sm text-muted mt-1 flex flex-wrap gap-x-2">
        <span>{{ t("common.creationDate") }}</span>
        <span class="text-default">{{ formatDateTime(recipient.createdAt) }}</span>
        <span class="text-dimmed">|</span>
        <span>{{ t("common.lastModification") }}</span>
        <span class="text-default">{{ formatDateTime(recipient.lastActivity) }}</span>
      </p>
    </div>

    <!-- Five labels do not fit a phone's width: below sm the tabs show their icon only. -->
    <UTabs
      v-if="tabs.length > 1"
      v-model="tab"
      :items="tabs"
      :content="false"
      class="w-full"
      :ui="{ list: 'w-full', trigger: 'grow min-w-0', label: 'truncate max-sm:sr-only' }"
    />

    <UCard v-if="tab === 'general'">
      <div v-if="loading" class="space-y-4">
        <USkeleton v-for="i in 2" :key="i" class="h-14 w-full" />
      </div>

      <UForm v-else :state="form" class="space-y-4" @submit="save">
        <UFormField :label="t('domains.form.active')" name="active">
          <USwitch v-model="form.active" />
        </UFormField>

        <UFormField
          :label="t('recipients.form.quotaMb')"
          name="quotaMb"
          :error="
            quotaUnderLimit
              ? t('recipients.form.quotaMin', { value: floorMb })
              : quotaOverLimit
                ? t('recipients.form.quotaMax', { value: maxQuotaMb })
                : undefined
          "
          :hint="t('recipients.form.quotaRange', { min: floorMb, max: maxQuotaMb })"
        >
          <!-- Slider and number field are two views of `form.quotaMb`, so
               moving either moves the other. -->
          <div class="space-y-4">
            <UInput v-model.number="form.quotaMb" type="number" :min="floorMb" :max="maxQuotaMb" class="w-32" />
            <USlider v-model="form.quotaMb" :min="floorMb" :max="sliderMax" :step="1" class="px-1" />
          </div>
        </UFormField>
      </UForm>

      <template #footer>
        <div class="flex justify-end gap-2">
          <UButton color="neutral" variant="ghost" :to="listPath">{{ t("common.cancel") }}</UButton>
          <UButton icon="i-lucide-save" :disabled="formInvalid" :loading="saving" @click="save">
            {{ t("common.save") }}
          </UButton>
        </div>
      </template>
    </UCard>

    <UCard v-else-if="tab === 'owner' && recipient && domainId">
      <MailboxOwnerField
        kind="recipients"
        :domain-id="domainId"
        :resource-id="recipient.id"
        :owner-email="recipient.ownerEmail"
        :can-assign="canAssignOwner"
        :can-unassign="canUnassignOwner"
        @changed="load"
      />
    </UCard>

    <DateRangeCard
      v-else-if="tab === 'validity'"
      v-model="form.validity"
      saveable
      :saving="savingValidity"
      :can-save="canSaveValidity"
      @save="saveValidity"
    />

    <UCard v-else-if="tab === 'password'">
      <template #header>
        <h2 class="font-semibold flex items-center gap-1.5">
          <UIcon name="i-lucide-key-round" class="size-4 text-muted" />
          {{ t("recipients.passwordCard.title") }}
        </h2>
      </template>

      <div class="space-y-3">
        <p class="text-sm text-muted">{{ t("recipients.form.passwordKeepHint") }}</p>
        <div class="flex flex-col sm:flex-row sm:items-end gap-2">
          <UFormField
            :label="t('recipients.form.newPassword')"
            :error="passwordTooShort ? t('recipients.form.passwordMin', { value: PASSWORD_MIN }) : undefined"
            class="flex-1 sm:max-w-sm"
          >
            <UInput
              v-model="form.password"
              type="password"
              autocomplete="new-password"
              :placeholder="t('recipients.form.newPasswordPlaceholder')"
              class="w-full"
            />
          </UFormField>
          <UButton icon="i-lucide-key-round" :disabled="!canChangePassword" :loading="changingPassword" @click="changePassword">
            {{ t("recipients.form.changePassword") }}
          </UButton>
        </div>
      </div>
    </UCard>

    <template v-else-if="tab === 'autoroute'">
      <MailboxAutorouteCard
        :folders="autorouteFolders"
        :rule-counts="autorouteRuleCounts"
        :loading="autorouteLoading"
        :load-failed="autorouteLoadFailed"
        :saving="autorouteSaving"
        @toggle="toggleAutoroute"
        @disable-all="disableAllAutoroute"
      />

      <MailboxAutorouteRules :rules="autorouteRules" :loading="autorouteLoading" />
    </template>
  </div>
</template>
