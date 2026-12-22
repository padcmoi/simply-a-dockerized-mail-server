export function useRelaySpfPlan(mechanisms: () => string[]) {
  const { call } = useApi();
  const { apiErrorMessage } = useApiError();

  const plan = ref<RelaySpfPlan | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let seq = 0;

  async function check() {
    const wanted = mechanisms();
    seq += 1;
    const mine = seq;
    if (!wanted.length) {
      plan.value = null;
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const answer = await call<RelaySpfPlan>("/config/postfix/relay-spf", {
        method: "POST",
        body: { mechanisms: wanted },
      });
      if (mine !== seq) return;
      plan.value = answer;
      error.value = null;
    } catch (err) {
      if (mine !== seq) return;
      error.value = apiErrorMessage(err);
    } finally {
      if (mine === seq) loading.value = false;
    }
  }

  const checkSoon = useDebounceFn(check, 600);

  watch(
    () => mechanisms().join(" "),
    () => checkSoon(),
    { immediate: true }
  );

  const ready = computed(() => plan.value?.domains.filter((domain) => domain.covered && !domain.multiple).length ?? 0);

  return { plan, loading, error, ready, check };
}
