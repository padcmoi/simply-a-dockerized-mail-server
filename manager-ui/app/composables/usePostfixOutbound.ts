type RelayField = "host" | "port" | "username" | "secret" | "spf";

export function usePostfixOutbound() {
  const { t } = useI18n();
  const { call } = useApi();
  const { apiErrorMessage } = useApiError();

  const mode = ref<OutboundMode>("local");
  const relays = ref<RelayForm[]>([]);
  // Sent back as is in local mode, so the relays and their keys wait for a
  // return to relay mode.
  const kept = ref<RelayView[]>([]);
  const dmarcReports = ref(false);
  const testing = ref<string | null>(null);
  const verdicts = ref<Record<string, { signature: string; verdict: RelayVerdict }>>({});
  let seq = 0;

  function fromView(view: RelayView) {
    return {
      uid: view.id,
      id: view.id,
      provider: view.provider,
      host: view.host,
      port: view.port,
      username: view.username,
      secret: "",
      spf: view.spf,
      stored: { host: view.host, port: view.port, hasSecret: view.hasSecret },
    } satisfies RelayForm;
  }

  function blank(provider: RelayProvider) {
    seq += 1;
    return {
      uid: `new-${seq}`,
      id: null,
      provider,
      secret: "",
      stored: null,
      ...RELAY_PRESETS[provider],
    } satisfies RelayForm;
  }

  function fill(view: OutboundView) {
    mode.value = view.mode;
    dmarcReports.value = view.dmarcReports;
    kept.value = view.relays;
    relays.value = view.relays.map(fromView);
  }

  // The API drops a stored key once the host or the port changes.
  function keyKept(relay: RelayForm) {
    return Boolean(
      relay.stored?.hasSecret && relay.stored.host === relay.host.trim().toLowerCase() && relay.stored.port === relay.port
    );
  }

  function errorsOf(relay: RelayForm, duplicate: boolean) {
    const errors: Partial<Record<RelayField, string>> = {};
    const host = relay.host.trim().toLowerCase();
    if (host.length > 253 || !RELAY_HOST.test(host)) errors.host = t("config.postfix.outbound.hostInvalid");
    else if (duplicate) errors.host = t("config.postfix.outbound.duplicate");
    if (!Number.isInteger(relay.port) || relay.port < 1 || relay.port > 65535) {
      errors.port = t("config.postfix.outbound.portRange");
    } else if (relay.port === RELAY_IMPLICIT_TLS_PORT) {
      errors.port = t("config.postfix.outbound.port465");
    }
    const username = relay.username.trim();
    if (!username || username.length > 255 || !RELAY_USERNAME.test(username)) {
      errors.username = t("config.postfix.outbound.usernameInvalid");
    }
    if (relay.secret) {
      if (relay.secret.length > 512 || !RELAY_SECRET.test(relay.secret) || /\p{Cc}/u.test(relay.secret)) {
        errors.secret = t("config.postfix.outbound.secretInvalid");
      }
    } else if (!keyKept(relay)) {
      errors.secret = t(
        relay.stored?.hasSecret ? "config.postfix.outbound.secretDropped" : "config.postfix.outbound.secretRequired"
      );
    }
    const spf = relay.spf.trim();
    if (spf.length > 255 || !RELAY_SPF.test(spf)) errors.spf = t("config.postfix.outbound.spfInvalid");
    return errors;
  }

  const errors = computed(() => {
    const seen = new Set<string>();
    return Object.fromEntries(
      relays.value.map((relay) => {
        const key = `${relay.host.trim().toLowerCase()}:${relay.port}`;
        const duplicate = seen.has(key);
        seen.add(key);
        return [relay.uid, errorsOf(relay, duplicate)];
      })
    );
  });

  const valid = computed(
    () =>
      mode.value === "local" ||
      (relays.value.length > 0 && relays.value.every((relay) => !Object.keys(errors.value[relay.uid] ?? {}).length))
  );

  const spfMechanisms = computed(() => [
    ...new Set(relays.value.map((relay) => relay.spf.trim().toLowerCase()).filter((spf) => RELAY_SPF.test(spf))),
  ]);
  const usesBrevo = computed(() => relays.value.some((relay) => relay.provider === "brevo"));
  const providers = computed(() => [...new Set(relays.value.map((relay) => relay.provider))]);

  function setMode(next: OutboundMode) {
    mode.value = next;
    if (next === "relay" && !relays.value.length) relays.value.push(blank("brevo"));
  }

  // A username only one provider uses goes with it.
  function setProvider(relay: RelayForm, provider: RelayProvider) {
    const fixed = RELAY_PRESETS[relay.provider].username;
    relay.provider = provider;
    if (provider === "custom") return;
    const { username, ...server } = RELAY_PRESETS[provider];
    Object.assign(relay, server);
    if (username) relay.username = username;
    else if (fixed && relay.username === fixed) relay.username = "";
  }

  function add() {
    if (relays.value.length >= MAX_RELAYS) return;
    relays.value.push(blank(relays.value.length ? "custom" : "brevo"));
  }

  function remove(index: number) {
    relays.value.splice(index, 1);
  }

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= relays.value.length) return;
    const [relay] = relays.value.splice(index, 1);
    if (relay) relays.value.splice(target, 0, relay);
  }

  function forget() {
    kept.value = [];
    relays.value = [];
  }

  function reset() {
    mode.value = "local";
    dmarcReports.value = false;
  }

  function body() {
    if (mode.value === "local") {
      return {
        mode: "local",
        relays: kept.value.map(({ id, provider, host, port, username, spf }) => ({ id, provider, host, port, username, spf })),
        dmarcReports: dmarcReports.value,
      };
    }
    return {
      mode: "relay",
      relays: relays.value.map((relay) => ({
        ...(relay.id ? { id: relay.id } : {}),
        provider: relay.provider,
        host: relay.host.trim().toLowerCase(),
        port: relay.port,
        username: relay.username.trim(),
        spf: relay.spf.trim(),
        ...(relay.secret ? { secret: relay.secret } : {}),
      })),
      dmarcReports: dmarcReports.value,
    };
  }

  // A verdict belongs to the values it was given: changed since, it is not shown.
  function signatureOf(relay: RelayForm) {
    return JSON.stringify([relay.host.trim().toLowerCase(), relay.port, relay.username.trim(), relay.secret]);
  }

  function verdictOf(relay: RelayForm) {
    const entry = verdicts.value[relay.uid];
    return entry && entry.signature === signatureOf(relay) ? entry.verdict : null;
  }

  function canTest(relay: RelayForm) {
    const found = errors.value[relay.uid] ?? {};
    return !found.host && !found.port && !found.username && !found.secret;
  }

  async function test(relay: RelayForm) {
    if (!canTest(relay)) return;
    testing.value = relay.uid;
    const signature = signatureOf(relay);
    try {
      const verdict = await call<RelayVerdict>("/config/postfix/relay-test", {
        method: "POST",
        body: {
          ...(relay.id && keyKept(relay) ? { id: relay.id } : {}),
          host: relay.host.trim().toLowerCase(),
          port: relay.port,
          username: relay.username.trim(),
          ...(relay.secret ? { secret: relay.secret } : {}),
        },
      });
      verdicts.value = { ...verdicts.value, [relay.uid]: { signature, verdict } };
    } catch (err) {
      verdicts.value = { ...verdicts.value, [relay.uid]: { signature, verdict: { ok: false, error: apiErrorMessage(err) } } };
    } finally {
      testing.value = null;
    }
  }

  return {
    mode,
    relays,
    kept,
    dmarcReports,
    testing,
    errors,
    valid,
    spfMechanisms,
    usesBrevo,
    providers,
    fill,
    keyKept,
    setMode,
    setProvider,
    add,
    remove,
    move,
    forget,
    reset,
    body,
    verdictOf,
    canTest,
    test,
  };
}

export type PostfixOutbound = ReturnType<typeof usePostfixOutbound>;
