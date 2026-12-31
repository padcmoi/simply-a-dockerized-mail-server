<script setup lang="ts">
// The mailboxes of the organization, each with whether this sign-in opens it;
// the ones it opens come ticked.
const selected = defineModel<string[]>({ required: true });
const props = defineProps<{ mailboxes: Mailbox[]; showHelp: boolean }>();

const { t } = useI18n();

const items = computed(() =>
  props.mailboxes.map((mailbox) => ({
    value: mailbox.address,
    label: mailbox.address,
    description: [
      mailbox.name,
      mailbox.access === true
        ? t("account.accessYes")
        : mailbox.access === false
          ? t("account.accessNo")
          : t("account.accessUnknown"),
    ]
      .filter(Boolean)
      .join(" · "),
    disabled: mailbox.access === false,
  }))
);
</script>

<template>
  <div class="space-y-3">
    <UCheckboxGroup v-model="selected" :items="items" variant="table" class="max-h-[28rem] overflow-y-auto" />
    <UAlert
      v-if="showHelp && mailboxes.some((mailbox) => mailbox.access === false)"
      color="warning"
      variant="subtle"
      icon="i-lucide-key-round"
      :description="t('account.noAccessHelp')"
    />
  </div>
</template>
