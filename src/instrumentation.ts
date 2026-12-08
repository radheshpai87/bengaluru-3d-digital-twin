/** Errors while a page is being drawn on the server end up in the admin panel too. */
export async function onRequestError(e: unknown, req: { path: string; method: string }) {
  // The import must sit inside this check: it is what keeps the database code out of the middleware's bundle.
  if (process.env.NEXT_RUNTIME === "nodejs") { const { fault } = await import("./lib/server/telemetry"); await fault("server", `${req.method} ${req.path.split("?")[0]}`, e); }
}
