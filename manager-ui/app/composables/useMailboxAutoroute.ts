// The auto-routing of one mailbox: a switch per folder, the flips saved as one
// list once they settle, and the AUTOROUTER rules in place. `endpoint` is the
// API path of the mailbox's auto-routing (My space or a domain's admin), null
// while what it is built from is not known yet.
export function useMailboxAutoroute(endpoint: () => string | null) {
  const { t } = useI18n();
  const { call } = useApi();
  const { apiErrorMessage } = useApiError();
  const toast = useToast();

  const state = ref<MailboxAutoroute | null>(null);
  const loading = ref(true);
  const loadFailed = ref(false);
  const saving = ref(false);
  // Bumped by every flip: an answer to a save sent before the last flip would
  // put the switch the owner just moved back where it was.
  let edits = 0;

  const folders = computed(() => state.value?.folders ?? []);
  const rules = computed(() => state.value?.rules ?? []);

  const autosave = useAutosave(save, 600);

  watch(endpoint, load, { immediate: true });

  async function load() {
    const path = endpoint();
    if (!path) return;
    loading.value = true;
    loadFailed.value = false;
    try {
      state.value = await call<MailboxAutoroute>(path);
    } catch {
      loadFailed.value = true;
    } finally {
      loading.value = false;
    }
  }

  function toggle(name: string, enabled: boolean) {
    if (!state.value) return;
    edits += 1;
    state.value = {
      ...state.value,
      folders: state.value.folders.map((folder) => (folder.name === name ? { ...folder, enabled } : folder)),
    };
    void autosave();
  }

  async function save() {
    const path = endpoint();
    if (!state.value || !path) return;
    const sent = edits;
    saving.value = true;
    try {
      const saved = await call<MailboxAutoroute>(path, {
        method: "PUT",
        body: { folders: state.value.folders.filter((folder) => folder.enabled).map((folder) => folder.name) },
      });
      if (sent === edits) state.value = saved;
      toast.add({ title: t("myspace.autoroute.saved"), color: "success" });
    } catch (err) {
      toast.add({ title: t("myspace.autoroute.saveFailed"), description: apiErrorMessage(err), color: "error", duration: 0 });
      await load();
    } finally {
      saving.value = false;
    }
  }

  return { folders, rules, loading, loadFailed, saving, toggle, load };
}
