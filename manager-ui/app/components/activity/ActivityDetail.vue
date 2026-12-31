<script setup lang="ts">
import { activityDetail } from "~/utils/activity-detail";

// One journal line read whole, in a panel beside the table it was picked from:
// who, on what, from where, and what its details hold. The table has room for
// one fact per line; here what the action changed reads as a diff, what went
// in red and what came in green, key by key.
const open = defineModel<boolean>("open", { default: false });
const props = defineProps<{ line: ActivityRow }>();

const { t } = useI18n();
const { formatDateTime } = useDateTime();
const { label, deviceLabel, countryName } = useActivityLabel();

const detail = computed(() => activityDetail(props.line.details));

// The object by its kind and its id, which outlive the name it had.
const entityCode = computed(() => [props.line.entityType, props.line.entityId].filter(Boolean).join(" · "));
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="label(line)"
    :description="formatDateTime(line.createdAt)"
    :ui="{ content: 'max-w-xl', description: 'select-text' }"
  >
    <template #body>
      <div class="space-y-6">
        <dl class="grid grid-cols-[minmax(0,7rem)_1fr] gap-x-4 gap-y-3 text-sm">
          <dt class="text-muted">{{ t("activity.detail.account") }}</dt>
          <dd class="min-w-0 break-words select-text">{{ line.actorEmail ?? t("activity.noAccount") }}</dd>

          <template v-if="line.entityLabel || entityCode">
            <dt class="text-muted">{{ t("activity.detail.entity") }}</dt>
            <dd class="min-w-0 break-words select-text">
              <span v-if="line.entityLabel" class="block">{{ line.entityLabel }}</span>
              <span v-if="entityCode" class="block font-mono text-xs text-muted select-all">{{ entityCode }}</span>
            </dd>
          </template>

          <template v-if="line.ip">
            <dt class="text-muted">{{ t("activity.detail.where") }}</dt>
            <dd class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 select-text">
              <span class="font-mono select-all">{{ line.ip }}</span>
              <template v-if="line.country">
                <CountryFlag :code="line.country" class="size-4 shrink-0" />
                <span>{{ countryName(line.country) }}</span>
              </template>
            </dd>
          </template>

          <template v-if="line.userAgent">
            <dt class="text-muted">{{ t("activity.detail.device") }}</dt>
            <dd class="min-w-0 select-text">
              {{ deviceLabel(line.userAgent) }}
              <span v-if="deviceLabel(line.userAgent) !== line.userAgent" class="block font-mono text-xs break-all text-muted">{{
                line.userAgent
              }}</span>
            </dd>
          </template>
        </dl>

        <section v-for="(diff, index) in detail.diffs" :key="index" class="overflow-hidden rounded-md border border-default">
          <header class="flex items-center justify-between gap-3 bg-elevated px-3 py-1.5 font-mono text-xs">
            <span class="min-w-0 truncate font-medium select-text">{{ diff.name ?? t("activity.detail.changes") }}</span>
            <span v-if="!diff.opaque" class="shrink-0">
              <span class="text-success">+{{ diff.added }}</span>
              <span class="ml-2 text-error">-{{ diff.removed }}</span>
            </span>
          </header>
          <p v-if="diff.opaque" class="px-3 py-2 text-xs text-muted">{{ t("activity.detail.opaque") }}</p>
          <ol v-else class="font-mono text-xs select-text">
            <li
              v-for="(entry, position) in diff.lines"
              :key="position"
              class="flex gap-2 px-3 py-0.5"
              :class="entry.sign === '+' ? 'bg-success/10 text-success' : 'bg-error/10 text-error'"
            >
              <span class="shrink-0 select-none">{{ entry.sign }}</span>
              <span class="min-w-0 break-all whitespace-pre-wrap">{{ entry.text }}</span>
            </li>
          </ol>
        </section>

        <section v-if="detail.facts.length">
          <h3 class="mb-2 text-xs font-medium tracking-wide text-muted uppercase">{{ t("activity.detail.facts") }}</h3>
          <dl class="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-4 gap-y-2">
            <template v-for="(fact, index) in detail.facts" :key="index">
              <dt class="truncate font-mono text-xs text-muted" :title="fact.key">{{ fact.key }}</dt>
              <dd class="min-w-0 font-mono text-xs break-all whitespace-pre-wrap select-text">{{ fact.value }}</dd>
            </template>
          </dl>
        </section>
      </div>
    </template>
  </USlideover>
</template>
