<script setup lang="ts">
const props = defineProps<{ outbound: PostfixOutbound; running: OutboundMode | null }>();

const { t } = useI18n();

const {
  mode,
  relays,
  kept,
  dmarcReports,
  testing,
  errors,
  spfMechanisms,
  usesBrevo,
  providers,
  keyKept,
  setMode,
  setProvider,
  add,
  remove,
  move,
  forget,
  verdictOf,
  canTest,
  test,
} = props.outbound;

const modeItems = computed(() => [
  {
    value: "local",
    label: t("config.postfix.outbound.local"),
    description: t("config.postfix.outbound.localHint"),
  },
  {
    value: "relay",
    label: t("config.postfix.outbound.relay"),
    description: t("config.postfix.outbound.relayHint"),
  },
]);

function text(provider: RelayProvider, key: "label" | "username" | "usernameHint" | "secret" | "secretHint" | "authenticate") {
  return t(`config.postfix.outbound.providers.${provider}.${key}`);
}

const providerItems = computed(() => RELAY_PROVIDERS.map((provider) => ({ value: provider, label: text(provider, "label") })));

const trackers = computed(() =>
  providers.value
    .filter((provider) => RELAY_TRACKS_LINKS.includes(provider))
    .map((provider) => text(provider, "label"))
    .join(", ")
);

function onMode(value: string) {
  setMode(value === "relay" ? "relay" : "local");
}

function onProvider(relay: RelayForm, value: string) {
  setProvider(relay, RELAY_PROVIDERS.find((provider) => provider === value) ?? "custom");
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <h2 class="font-semibold">{{ t("config.postfix.outbound.title") }}</h2>
        <PostfixRunningMode :running="running" :chosen="mode" />
      </div>
    </template>

    <div class="space-y-6">
      <URadioGroup
        :model-value="mode"
        variant="card"
        :items="modeItems"
        :ui="{ fieldset: 'grid grid-cols-1 md:grid-cols-2 gap-3', item: 'p-3' }"
        @update:model-value="onMode"
      />

      <div
        v-if="mode === 'local' && kept.length"
        class="rounded-md border border-default p-3 text-sm flex flex-wrap items-center justify-between gap-2"
      >
        <span class="text-muted">{{ t("config.postfix.outbound.kept", { count: kept.length }) }}</span>
        <UButton size="xs" color="neutral" variant="outline" icon="i-lucide-trash-2" @click="forget">
          {{ t("config.postfix.outbound.forget") }}
        </UButton>
      </div>

      <template v-if="mode === 'relay'">
        <p class="text-sm text-muted">{{ t("config.postfix.outbound.orderHint") }}</p>

        <div class="rounded-md border border-default p-3 space-y-2">
          <USwitch
            v-model="dmarcReports"
            :label="t('config.postfix.outbound.dmarcReports.label')"
            :description="t('config.postfix.outbound.dmarcReports.hint')"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="link"
            trailing-icon="i-lucide-arrow-right"
            to="/admin/config/dmarc/settings"
            class="px-0"
          >
            {{ t("config.postfix.outbound.dmarcReports.settings") }}
          </UButton>
        </div>

        <div
          v-for="(relay, index) in relays"
          :key="relay.uid"
          class="rounded-lg border border-default p-3 sm:p-4 space-y-4 min-w-0"
        >
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <h3 class="font-medium text-sm">{{ t("config.postfix.outbound.relayTitle", { n: index + 1 }) }}</h3>
              <UBadge :color="index === 0 ? 'primary' : 'neutral'" variant="subtle" size="sm">
                {{ t(index === 0 ? "config.postfix.outbound.primary" : "config.postfix.outbound.fallback") }}
              </UBadge>
            </div>
            <div class="flex items-center gap-1">
              <UButton
                icon="i-lucide-arrow-up"
                color="neutral"
                variant="ghost"
                size="xs"
                square
                :disabled="index === 0"
                :aria-label="t('config.postfix.outbound.moveUp')"
                @click="move(index, -1)"
              />
              <UButton
                icon="i-lucide-arrow-down"
                color="neutral"
                variant="ghost"
                size="xs"
                square
                :disabled="index === relays.length - 1"
                :aria-label="t('config.postfix.outbound.moveDown')"
                @click="move(index, 1)"
              />
              <UButton
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                size="xs"
                square
                :disabled="relays.length === 1"
                :aria-label="t('config.postfix.outbound.remove')"
                @click="remove(index)"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <UFormField :label="t('config.postfix.outbound.providerLabel')" :name="`provider-${relay.uid}`">
              <USelectMenu
                :model-value="relay.provider"
                value-key="value"
                :items="providerItems"
                :search-input="false"
                class="w-full"
                @update:model-value="onProvider(relay, $event)"
              />
            </UFormField>

            <div class="grid grid-cols-[1fr_7rem] gap-3">
              <UFormField :label="t('config.postfix.outbound.host')" :name="`host-${relay.uid}`" :error="errors[relay.uid]?.host">
                <UInput v-model.trim="relay.host" maxlength="253" autocomplete="off" class="w-full" />
              </UFormField>
              <UFormField :label="t('config.postfix.outbound.port')" :name="`port-${relay.uid}`" :error="errors[relay.uid]?.port">
                <UInput v-model.number="relay.port" type="number" :min="1" :max="65535" class="w-full" />
              </UFormField>
            </div>

            <UFormField
              :label="text(relay.provider, 'username')"
              :name="`username-${relay.uid}`"
              :description="text(relay.provider, 'usernameHint')"
              :error="errors[relay.uid]?.username"
            >
              <UInput v-model.trim="relay.username" maxlength="255" autocomplete="off" class="w-full" />
            </UFormField>

            <UFormField
              :label="text(relay.provider, 'secret')"
              :name="`secret-${relay.uid}`"
              :description="keyKept(relay) ? t('config.postfix.outbound.secretKept') : text(relay.provider, 'secretHint')"
              :error="errors[relay.uid]?.secret"
            >
              <UInput
                v-model="relay.secret"
                type="password"
                maxlength="512"
                autocomplete="new-password"
                :placeholder="keyKept(relay) ? '••••••••' : ''"
                class="w-full"
              />
            </UFormField>

            <UFormField
              :label="t('config.postfix.outbound.spf')"
              :name="`spf-${relay.uid}`"
              :description="t('config.postfix.outbound.spfHint')"
              :error="errors[relay.uid]?.spf"
              class="sm:col-span-2"
            >
              <UInput v-model.trim="relay.spf" maxlength="255" autocomplete="off" class="w-full sm:w-96 font-mono" />
            </UFormField>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <UButton
              icon="i-lucide-plug-zap"
              color="neutral"
              variant="outline"
              size="sm"
              :loading="testing === relay.uid"
              :disabled="!canTest(relay) || (testing !== null && testing !== relay.uid)"
              @click="test(relay)"
            >
              {{ t("config.postfix.outbound.test") }}
            </UButton>
            <span class="text-xs text-muted">{{ t("config.postfix.outbound.testHint") }}</span>
          </div>

          <UAlert
            v-if="verdictOf(relay)?.ok"
            color="success"
            variant="subtle"
            icon="i-lucide-check"
            :title="t('config.postfix.outbound.testOk')"
          />
          <UAlert
            v-else-if="verdictOf(relay)"
            color="error"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            :title="t('config.postfix.outbound.testFailed')"
            :description="verdictOf(relay)?.error ?? ''"
            :ui="{ description: 'font-mono text-xs break-all' }"
          />
        </div>

        <UButton v-if="relays.length < MAX_RELAYS" icon="i-lucide-plus" color="neutral" variant="outline" @click="add">
          {{ t("config.postfix.outbound.add") }}
        </UButton>

        <UAlert color="info" variant="subtle" icon="i-lucide-list-checks" :title="t('config.postfix.outbound.todoTitle')">
          <template #description>
            <ol class="list-decimal ps-4 space-y-3 mt-1">
              <li class="space-y-2">
                <p>{{ t("config.postfix.outbound.todoAuthenticate") }}</p>
                <ul class="space-y-2">
                  <li
                    v-for="provider in providers"
                    :key="provider"
                    class="rounded-md border border-default bg-default p-2 space-y-1 text-default"
                  >
                    <p>
                      <span class="font-medium">{{ text(provider, "label") }}</span> :
                      {{ text(provider, "authenticate") }}
                    </p>
                    <UButton
                      v-if="RELAY_GUIDES[provider]"
                      :to="RELAY_GUIDES[provider] ?? undefined"
                      target="_blank"
                      external
                      size="xs"
                      color="primary"
                      variant="soft"
                      trailing-icon="i-lucide-external-link"
                    >
                      {{ t("config.postfix.outbound.guide") }}
                    </UButton>
                  </li>
                </ul>
              </li>
              <li class="space-y-2">
                <p>{{ t("config.postfix.outbound.todoSpf") }}</p>
                <PostfixRelaySpfPlan :mechanisms="spfMechanisms" />
              </li>
              <li v-if="trackers">{{ t("config.postfix.outbound.todoTracking", { providers: trackers }) }}</li>
              <li v-if="usesBrevo">{{ t("config.postfix.outbound.todoBrevoPlan") }}</li>
              <li>{{ t("config.postfix.outbound.todoDeliverability") }}</li>
            </ol>
          </template>
        </UAlert>

        <UAlert color="neutral" variant="subtle" icon="i-lucide-route" :title="t('config.postfix.outbound.routeTitle')">
          <template #description>
            <ul class="list-disc ps-4 space-y-1 mt-1">
              <li>{{ t("config.postfix.outbound.routeRelayed") }}</li>
              <li>{{ t("config.postfix.outbound.routeDirect") }}</li>
              <li>{{ t("config.postfix.outbound.routeLocal") }}</li>
            </ul>
          </template>
        </UAlert>
      </template>

      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span class="text-muted">{{ t("config.postfix.outbound.mailPage") }}</span>
        <UButton icon="i-lucide-mail" color="neutral" variant="ghost" size="sm" to="/admin/config/mail">
          {{ t("config.mail.cardTitle") }}
        </UButton>
      </div>
    </div>
  </UCard>
</template>
