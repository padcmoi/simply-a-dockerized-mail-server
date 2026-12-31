<script setup lang="ts">
// The provider's own sign-in: a person for their mailbox, an administrator for
// the mailboxes of their organization.
const emit = defineEmits<{ pick: [SignInMode] }>();
defineProps<{ provider: Provider; ways: SignInWays }>();

const { t } = useI18n();
</script>

<template>
  <div class="space-y-3">
    <UButton v-if="ways.mailbox" icon="i-lucide-log-in" size="lg" block @click="emit('pick', 'mailbox')">
      {{ provider === "microsoft" ? t("signIn.microsoftMailbox") : t("signIn.googleMailbox") }}
    </UButton>
    <UButton
      v-if="ways.organization"
      icon="i-lucide-building-2"
      size="lg"
      color="neutral"
      variant="outline"
      block
      @click="emit('pick', 'organization')"
    >
      {{ provider === "microsoft" ? t("signIn.microsoftOrganization") : t("signIn.googleOrganization") }}
    </UButton>
    <UAlert
      color="info"
      variant="subtle"
      icon="i-lucide-shield-check"
      :description="provider === 'microsoft' ? t('signIn.noteMicrosoft') : t('signIn.noteGoogle')"
    />
  </div>
</template>
