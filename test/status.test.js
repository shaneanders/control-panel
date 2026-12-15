import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { createServer as createNetServer } from "node:net"
import { checkService, statusFromOutcome } from "../server/status.js"

test("any HTTP answer is up, whatever its status code", () => {
  for (const code of [200, 301, 302, 401, 403, 404, 500, 503]) {
    assert.deepEqual(statusFromOutcome({ statusCode: code }), { status: "up", detail: `HTTP ${code}` })
  }
})

test("no answer is down, with a reason a person can read", () => {
  assert.deepEqual(statusFromOutcome({ error: "ECONNREFUSED" }), { status: "down", detail: "connection refused" })
  assert.deepEqual(statusFromOutcome({ error: "TIMEOUT" }), { status: "down", detail: "no answer" })
  assert.deepEqual(statusFromOutcome({ error: "EHOSTUNREACH" }), { status: "down", detail: "host unreachable" })
  assert.deepEqual(statusFromOutcome({ error: "EPROTO" }), { status: "down", detail: "EPROTO" })
  assert.deepEqual(statusFromOutcome({}), { status: "down", detail: "unknown error" })
})

// Real sockets: a login wall, a redirect, a server that never answers, and a
// port nobody listens on.
const servers = []
const ports = {}
const listen = (server) => new Promise((r) => server.listen(0, "127.0.0.1", () => r(server.address().port)))

before(async () => {
  const login = createServer((req, res) => { res.writeHead(401).end() })
  const redirect = createServer((req, res) => { res.writeHead(302, { Location: "/login" }).end() })
  const silent = createNetServer(() => {}) // accepts, then says nothing
  const closed = createNetServer()
  servers.push(login, redirect, silent)
  ports.login = await listen(login)
  ports.redirect = await listen(redirect)
  ports.silent = await listen(silent)
  ports.closed = await listen(closed)
  await new Promise((r) => closed.close(r))
})

after(() => {
  for (const s of servers) {
    s.closeAllConnections?.()
    s.close()
  }
})

const service = (port, path = "/") => ({ name: "t", port, path, scheme: "http" })

test("a login wall counts as up", async () => {
  assert.equal((await checkService("127.0.0.1", service(ports.login))).status, "up")
})

test("a redirect counts as up, and isn't followed", async () => {
  assert.deepEqual(await checkService("127.0.0.1", service(ports.redirect, "/web")), { status: "up", detail: "HTTP 302" })
})

test("a closed port is down", async () => {
  assert.deepEqual(await checkService("127.0.0.1", service(ports.closed)), { status: "down", detail: "connection refused" })
})

test("a server that never answers is down after the timeout", async () => {
  const started = Date.now()
  assert.deepEqual(await checkService("127.0.0.1", service(ports.silent), 200), { status: "down", detail: "no answer" })
  assert.ok(Date.now() - started < 1000)
})
