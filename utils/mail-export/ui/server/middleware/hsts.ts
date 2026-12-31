// Served over HTTPS (see server-start.mjs): browsers keep to it for a year.
export default defineEventHandler((event) => {
  if (process.env.NITRO_SSL_CERT) setResponseHeader(event, "Strict-Transport-Security", "max-age=31536000");
});
