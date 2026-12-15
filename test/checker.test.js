import { test } from "node:test"
import assert from "node:assert/strict"
import { createChecker } from "../server/checker.js"

const sonarr = { name: "Sonarr", port: 8989, path: "/", scheme: "http", icon: null }
const plex = { name: "Plex", port: 32400, path: "/web", scheme: "http", icon: null }

test("unknown until the first round, then each Service's Status", async () => {
  const checker = createChecker({
    loadList: async () => ({ services: [sonarr, plex] }),
    check: async (s) => s === plex ? { status: "down", detail: "connection refused" } : { status: "up", detail: "HTTP 200" },
    now: () => 1000,
  })
  assert.deepEqual(checker.snapshot(), { services: [], errors: [], checkedAt: null })

  await checker.refresh()
  const snap = checker.snapshot()
  assert.equal(snap.checkedAt, 1000)
  assert.deepEqual(snap.services.map((s) => [s.name, s.status, s.detail]), [
    ["Sonarr", "up", "HTTP 200"],
    ["Plex", "down", "connection refused"],
  ])
})

test("a broken Service list keeps the last good one under the errors", async () => {
  let list = { services: [sonarr] }
  const checker = createChecker({ loadList: async () => list, check: async () => ({ status: "up", detail: "" }) })
  await checker.refresh()

  list = { errors: ["service 1: \"port\" must be a whole number from 1 to 65535"] }
  await checker.refresh()
  let snap = checker.snapshot()
  assert.deepEqual(snap.errors, list.errors)
  assert.deepEqual(snap.services.map((s) => [s.name, s.status]), [["Sonarr", "up"]])

  list = { services: [sonarr, plex] }
  await checker.refresh()
  snap = checker.snapshot()
  assert.deepEqual(snap.errors, [])
  assert.equal(snap.services.length, 2)
})

test("broken from the start shows only the errors", async () => {
  const checker = createChecker({ loadList: async () => ({ errors: ["file not found"] }), check: async () => assert.fail() })
  await checker.refresh()
  assert.deepEqual(checker.snapshot().services, [])
  assert.deepEqual(checker.snapshot().errors, ["file not found"])
})

test("concurrent refreshes share one round", async () => {
  let rounds = 0
  const checker = createChecker({ loadList: async () => { rounds++; return { services: [sonarr] } }, check: async () => ({ status: "up", detail: "" }) })
  await Promise.all([checker.refresh(), checker.refresh(), checker.refresh()])
  assert.equal(rounds, 1)
})
