// Pure helpers shared by the page and the tests.

// A Service's web UI, on the host name the browser used to reach the Panel,
// so links keep working whatever the Home server is called.
export function serviceUrl(location, service) {
  const host = location.hostname.includes(":") ? `[${location.hostname}]` : location.hostname
  return `${service.scheme}://${host}:${service.port}${service.path}`
}

// "just now", "12s ago", "3m ago": how long since the last check.
export function ageText(ms) {
  if (ms < 2000) return "just now"
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  return `${Math.floor(m / 60)}h ago`
}

// The words under a Service's name.
export function statusText(service) {
  if (service.status === "up") return "up"
  if (service.status === "down") return "down"
  return "checking…"
}

// Changes that need the tiles redrawn, rather than just their Status updated.
export function layoutKey(services) {
  return JSON.stringify(services.map((s) => [s.name, s.scheme, s.port, s.path, s.icon]))
}
