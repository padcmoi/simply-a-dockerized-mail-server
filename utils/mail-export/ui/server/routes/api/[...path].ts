import { request } from "node:http";

// Every /api request streamed to the Python API and its answer streamed back.
// Not Nitro's proxy: it reads the upstream body as fast as the API sends it, so
// an archive of several gigabytes downloaded slowly would pile up in memory,
// where pipe() waits for the browser. Redirects are handed to the browser, the
// only one that can follow a sign-in to the provider, and the client address
// replaces any X-Forwarded-For the client sent.
export default defineEventHandler((event) => {
  const { req, res } = event.node;
  const target = new URL(req.url ?? "/", useRuntimeConfig(event).apiTarget);
  const headers = { ...req.headers, host: target.host, "x-forwarded-for": (getRequestIP(event) ?? "").replace(/^::ffff:/, "") };

  return new Promise<void>((resolve) => {
    const upstream = request(target, { method: req.method, headers }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
      answer.on("end", () => resolve());
      res.on("close", () => {
        answer.destroy();
        resolve();
      });
    });
    upstream.on("error", () => {
      if (!res.headersSent) {
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { code: "network", detail: null } }));
      }
      resolve();
    });
    req.pipe(upstream);
  });
});
