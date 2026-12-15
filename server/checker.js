// Holds the Service list and each Service's latest Status. Every open page
// shares this one copy, so Services are asked once per round, however many
// devices are watching.
//
// loadList: () -> Promise<{ services } | { errors }>, read again every round so
//   an edited Service list shows up without a restart.
// check: (service) -> Promise<{ status, detail }>
export function createChecker({ loadList, check, now = Date.now }) {
  let services = []
  let errors = []
  let results = new Map()
  let checkedAt = null
  let inFlight = null

  async function round() {
    const list = await loadList()
    if (list.errors) {
      // Keep showing the last good list, under the error.
      errors = list.errors
    } else {
      errors = []
      services = list.services
    }
    const current = services
    const outcomes = await Promise.all(current.map((s) => check(s)))
    results = new Map(current.map((s, i) => [key(s), outcomes[i]]))
    checkedAt = now()
  }

  // Concurrent callers share one round.
  function refresh() {
    if (!inFlight) inFlight = round().finally(() => { inFlight = null })
    return inFlight
  }

  function snapshot() {
    return {
      services: services.map((s) => {
        const r = results.get(key(s))
        return { ...s, status: r ? r.status : "unknown", detail: r ? r.detail : "" }
      }),
      errors,
      checkedAt,
    }
  }

  return { refresh, snapshot }
}

// A Service whose address changed hasn't been checked yet.
const key = (s) => `${s.name}\n${s.scheme}://${s.port}${s.path}`
