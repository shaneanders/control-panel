// Reads the Service list: a JSON array of Services, e.g.
//
//   [{ "name": "Sonarr", "port": 8989, "icon": "sonarr" }]
//
// Returns { services } or { errors }. Errors are written for the person
// editing the file: they name the Service and the field that is wrong.

const FIELDS = ["name", "port", "path", "scheme", "icon"]
const SCHEMES = ["http", "https"]

// icons: the icon names the Panel ships (file names without .svg).
export function parseServiceList(text, icons = new Set()) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { errors: [`not valid JSON: ${e.message}`] }
  }
  if (!Array.isArray(raw)) return { errors: ["must be a JSON array of services, [ {...}, {...} ]"] }

  const errors = []
  const services = []
  const names = new Set()

  raw.forEach((entry, i) => {
    const label = typeof entry?.name === "string" && entry.name.trim() !== ""
      ? `service ${i + 1} (${entry.name.trim()})`
      : `service ${i + 1}`
    const fail = (msg) => errors.push(`${label}: ${msg}`)

    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return fail("must be an object")

    for (const key of Object.keys(entry)) {
      if (!FIELDS.includes(key)) fail(`unknown field "${key}" (expected ${FIELDS.join(", ")})`)
    }

    const name = typeof entry.name === "string" ? entry.name.trim() : ""
    if (name === "") fail('"name" is required')
    else if (names.has(name.toLowerCase())) fail(`"name" is used by another service`)
    names.add(name.toLowerCase())

    const port = entry.port
    if (!Number.isInteger(port) || port < 1 || port > 65535) fail('"port" must be a whole number from 1 to 65535')

    const path = entry.path ?? "/"
    if (typeof path !== "string" || !path.startsWith("/")) fail('"path" must start with "/"')

    const scheme = entry.scheme ?? "http"
    if (!SCHEMES.includes(scheme)) fail('"scheme" must be "http" or "https"')

    const icon = entry.icon ?? null
    if (icon !== null && !icons.has(icon)) {
      fail(`no icon called "${icon}" (have: ${[...icons].sort().join(", ") || "none"})`)
    }

    services.push({ name, port, path, scheme, icon })
  })

  return errors.length > 0 ? { errors } : { services }
}
