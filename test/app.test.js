import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { fileURLToPath } from "node:url"
import { createApp, iconNames, loadStatic } from "../server/app.js"
import { createChecker } from "../server/checker.js"
import { readConfig } from "../server/config.js"
import { ageText, serviceUrl, statusText } from "../public/model.js"

let server
let base
let files

before(async () => {
  files = loadStatic(fileURLToPath(new URL("../public", import.meta.url)))
  const checker = createChecker({
    loadList: async () => ({ services: [{ name: "Sonarr", port: 8989, path: "/", scheme: "http", icon: "sonarr" }] }),
    check: async () => ({ status: "up", detail: "HTTP 200" }),
    now: () => 5000,
  })
  await checker.refresh()
  server = createServer(createApp({ checker, files, checkSeconds: 15 }))
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  base = `http://127.0.0.1:${server.address().port}`
})

after(() => server.close())

test("serves the page, its scripts, fonts and icons", async () => {
  for (const [path, type] of [["/", "text/html"], ["/app.js", "text/javascript"], ["/model.js", "text/javascript"], ["/style.css", "text/css"], ["/favicon.svg", "image/svg+xml"], ["/icons/plex.svg", "image/svg+xml"], ["/fonts/JetBrainsMonoNerdFont-Regular.woff2", "font/woff2"]]) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200, path)
    assert.ok(res.headers.get("content-type").startsWith(type), path)
  }
})

test("/api/status returns the snapshot and the check interval", async () => {
  const res = await fetch(base + "/api/status")
  assert.equal(res.headers.get("cache-control"), "no-store")
  assert.deepEqual(await res.json(), {
    services: [{ name: "Sonarr", port: 8989, path: "/", scheme: "http", icon: "sonarr", status: "up", detail: "HTTP 200" }],
    errors: [],
    checkedAt: 5000,
    checkSeconds: 15,
  })
})

test("only GET and HEAD, and nothing outside public/", async () => {
  assert.equal((await fetch(base + "/", { method: "POST" })).status, 405)
  assert.equal((await fetch(base + "/../package.json")).status, 404)
  assert.equal((await fetch(base + "/healthz")).status, 200)
})

test("icon names come from public/icons", () => {
  assert.deepEqual([...iconNames(files)].sort(), ["fronius", "plex", "qbittorrent", "sabnzbd", "sonarr"])
})

test("links use the host name the browser used", () => {
  const sonarr = { scheme: "http", port: 8989, path: "/" }
  assert.equal(serviceUrl({ hostname: "server" }, sonarr), "http://server:8989/")
  assert.equal(serviceUrl({ hostname: "192.168.1.20" }, { scheme: "https", port: 32400, path: "/web" }), "https://192.168.1.20:32400/web")
  assert.equal(serviceUrl({ hostname: "fe80::1" }, sonarr), "http://[fe80::1]:8989/")
})

test("status and age words", () => {
  assert.equal(statusText({ status: "up" }), "up")
  assert.equal(statusText({ status: "down", detail: "no answer" }), "down")
  assert.equal(statusText({ status: "unknown" }), "checking…")
  assert.equal(ageText(500), "just now")
  assert.equal(ageText(12_000), "12s ago")
  assert.equal(ageText(185_000), "3m ago")
})

test("config defaults and limits", () => {
  assert.deepEqual(readConfig({}).config, { port: 8080, checkSeconds: 15, checkHost: "host.docker.internal", servicesFile: "services.json" })
  assert.equal(readConfig({ CHECK_SECONDS: "1" }).config.checkSeconds, 5)
  assert.deepEqual(readConfig({ PORT: "0", CHECK_SECONDS: "x" }).errors, ["PORT must be between 1 and 65535", "CHECK_SECONDS must be a whole number"])
})
