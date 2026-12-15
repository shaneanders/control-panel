// Reads settings from the environment. Returns { config } or { errors }.
// These are startup settings only; mistakes in the Service list itself are
// shown on the page instead (see services.js).
export function readConfig(env) {
  const errors = []

  const port = integer(env.PORT, 8080)
  if (port === null || port < 1 || port > 65535) errors.push("PORT must be between 1 and 65535")

  const checkSeconds = integer(env.CHECK_SECONDS, 15)
  if (checkSeconds === null) errors.push("CHECK_SECONDS must be a whole number")

  const checkHost = (env.CHECK_HOST || "").trim() || "host.docker.internal"
  const servicesFile = (env.SERVICES_FILE || "").trim() || "services.json"

  if (errors.length > 0) return { errors }
  return {
    config: {
      port,
      // Each round asks every Service, so keep a floor.
      checkSeconds: Math.max(5, checkSeconds),
      checkHost,
      servicesFile,
    },
  }
}

function integer(text, fallback) {
  const trimmed = String(text ?? "").trim()
  if (trimmed === "") return fallback
  return /^\d+$/.test(trimmed) ? parseInt(trimmed, 10) : null
}
