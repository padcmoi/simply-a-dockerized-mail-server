// Calls to the API, each answering { ok: true, data } or { ok: false, error }.
type Answer<T> = { ok: true; data: T } | { ok: false; error: ApiProblem };

// The { error: { code, detail } } the API answers with a failure, or null.
function problemOf(value: unknown) {
  if (typeof value !== "object" || value === null || !("error" in value)) return null;
  const error = value.error;
  if (typeof error !== "object" || error === null || !("code" in error) || typeof error.code !== "string") return null;
  return {
    code: error.code,
    detail: "detail" in error && typeof error.detail === "string" ? error.detail : null,
  } satisfies ApiProblem;
}

export function useExportApi() {
  async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: object, bearer?: string | null) {
    try {
      const data = await $fetch<T>(path, {
        method,
        body,
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : undefined,
      });
      return { ok: true, data } satisfies Answer<T>;
    } catch (error) {
      const payload = typeof error === "object" && error !== null && "data" in error ? error.data : null;
      return { ok: false, error: problemOf(payload) ?? { code: "network", detail: null } } satisfies Answer<T>;
    }
  }

  return { call };
}
