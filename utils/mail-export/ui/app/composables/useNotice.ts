// A success fades after five seconds; a problem stays until it is closed.
export function useNotice() {
  const toast = useToast();
  const { t, te } = useI18n();

  function problemText(problem: ApiProblem | null | undefined) {
    if (!problem) return t("error.internal");
    const key = `error.${problem.code}`;
    const text = te(key) ? t(key) : t("error.internal");
    return problem.detail ? `${text} (${problem.detail})` : text;
  }

  function success(title: string) {
    toast.add({ title, color: "success", icon: "i-lucide-circle-check", duration: 5000 });
  }

  function problem(title: string) {
    toast.add({ title, color: "error", icon: "i-lucide-circle-alert", duration: 0 });
  }

  return { problemText, success, problem };
}
