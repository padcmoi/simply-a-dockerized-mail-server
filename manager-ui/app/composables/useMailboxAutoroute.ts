// The auto-routing of one mailbox: a switch per folder, the flips saved as one
// list once they settle, and the AUTOROUTER rules in place, kept live by the
// realtime `topic` (a folder added from a mail client, a rule a move wrote).
// `endpoint` is the API path of the mailbox's auto-routing (My space or a
// domain's admin); both are null while what they are built from is not known.
export function useMailboxAutoroute(endpoint: () => string | null, topic: () => string | null) {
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
  // The flips the server is known to hold: until it holds the last one, a
  // pushed frame keeps the switches as the owner left them.
  let stored = 0;

  const folders = computed(() => state.value?.folders ?? []);
  const rules = computed(() => state.value?.rules ?? []);

  const autosave = useAutosave(save, 600);

  watch(endpoint, load, { immediate: true });

  const pushed = useRealtimeTopic<MailboxAutoroute>(topic);
  watch(pushed, (next) => {
    if (!next) return;
    state.value = stored === edits ? next : withLocalSwitches(next);
  });

  function withLocalSwitches(next: MailboxAutoroute) {
    const local = new Map((state.value?.folders ?? []).map((folder) => [folder.name, folder.enabled]));
    const folders = next.folders.map((folder) => ({ ...folder, enabled: local.get(folder.name) ?? folder.enabled }));
    const enabled = new Set(folders.filter((folder) => folder.enabled).map((folder) => folder.name));
    return { folders, rules: next.rules.map((rule) => ({ ...rule, folderEnabled: enabled.has(rule.folder) })) };
  }

  async function load() {
    const path = endpoint();
    if (!path) return;
    loading.value = true;
    loadFailed.value = false;
    const asked = edits;
    try {
      state.value = await call<MailboxAutoroute>(path);
      stored = asked;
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
      if (sent === edits) {
        state.value = saved;
        stored = sent;
      }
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
