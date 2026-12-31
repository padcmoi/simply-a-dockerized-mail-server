import { StorageSerializers } from "@vueuse/core";

// What the tab holds: the token of a password export, the session of a sign-in
// through a provider. In sessionStorage, gone with the tab; the password of a
// running export only in memory, to continue it without typing it again.
const JOB_KEY = "simply-mail-export-job";
const SESSION_KEY = "simply-mail-export-session";

const secret = ref<string | null>(null);

export function useExportSession() {
  const job = useSessionStorage<{ id: string; token: string } | null>(JOB_KEY, null, {
    initOnMounted: true,
    serializer: StorageSerializers.object,
  });
  const session = useSessionStorage<string | null>(SESSION_KEY, null, { initOnMounted: true });

  function keepJob(id: string, token: string, password: string | null) {
    job.value = { id, token };
    if (password) secret.value = password;
  }

  function forgetJob() {
    job.value = null;
    secret.value = null;
  }

  return { job, session, secret, keepJob, forgetJob };
}
