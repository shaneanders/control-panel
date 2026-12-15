import http from "node:http"
import https from "node:https"

export const CHECK_TIMEOUT_MS = 2000

// A Service is up when its web UI answers at all: a login page, a 401 or a
// redirect still means a person can open it. Only no answer means down.
//
// outcome: { statusCode } when the Service answered, { error } when it didn't.
export function statusFromOutcome(outcome) {
  if (Number.isInteger(outcome.statusCode)) return { status: "up", detail: `HTTP ${outcome.statusCode}` }
  return { status: "down", detail: describeError(outcome.error) }
}

function describeError(code) {
  switch (code) {
    case "ECONNREFUSED": return "connection refused"
    case "TIMEOUT": return "no answer"
    case "EHOSTUNREACH":
    case "ENETUNREACH": return "host unreachable"
    case "ENOTFOUND":
    case "EAI_AGAIN": return "host not found"
    case "ECONNRESET": return "connection reset"
    default: return code ? String(code) : "unknown error"
  }
}

// Asks one Service for its web UI and reports what happened. Never rejects.
export function checkService(host, service, timeoutMs = CHECK_TIMEOUT_MS) {
  const client = service.scheme === "https" ? https : http
  return new Promise((resolve) => {
    let done = false
    const finish = (outcome) => {
      if (done) return
      done = true
      clearTimeout(timer)
      req.destroy()
      resolve(statusFromOutcome(outcome))
    }
    const req = client.get({
      host,
      port: service.port,
      path: service.path,
      // A self-signed certificate still means the Service is answering.
      rejectUnauthorized: false,
      headers: { "User-Agent": "control-panel" },
    }, (res) => {
      res.resume()
      finish({ statusCode: res.statusCode })
    })
    req.on("error", (e) => finish({ error: e.code }))
    // Covers the whole attempt, connecting included.
    const timer = setTimeout(() => finish({ error: "TIMEOUT" }), timeoutMs)
  })
}
