import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { parseServiceList } from "../server/services.js"

const icons = new Set(["plex", "sonarr"])
const parse = (value) => parseServiceList(JSON.stringify(value), icons)

test("fills in path and scheme", () => {
  assert.deepEqual(parse([{ name: "Sonarr", port: 8989, icon: "sonarr" }]), {
    services: [{ name: "Sonarr", port: 8989, path: "/", scheme: "http", icon: "sonarr" }],
  })
})

test("keeps path and scheme when given, and an icon is optional", () => {
  assert.deepEqual(parse([{ name: " Plex ", port: 32400, path: "/web", scheme: "https" }]).services, [
    { name: "Plex", port: 32400, path: "/web", scheme: "https", icon: null },
  ])
})

test("an empty list is valid", () => {
  assert.deepEqual(parse([]), { services: [] })
})

test("broken JSON says where", () => {
  const { errors } = parseServiceList('[{ "name": "Plex", }]', icons)
  assert.equal(errors.length, 1)
  assert.match(errors[0], /^not valid JSON: .*position \d+/)
})

test("must be an array", () => {
  assert.deepEqual(parse({ name: "Plex" }).errors, ["must be a JSON array of services, [ {...}, {...} ]"])
})

test("names each bad field and the service it belongs to", () => {
  const { errors } = parse([
    { name: "Plex", port: 32400 },
    { name: "Sonarr", prot: 8989 },
    { port: 0, path: "web", scheme: "ftp", icon: "nope" },
    "Plex",
  ])
  assert.deepEqual(errors, [
    'service 2 (Sonarr): unknown field "prot" (expected name, port, path, scheme, icon)',
    'service 2 (Sonarr): "port" must be a whole number from 1 to 65535',
    'service 3: "name" is required',
    'service 3: "port" must be a whole number from 1 to 65535',
    'service 3: "path" must start with "/"',
    'service 3: "scheme" must be "http" or "https"',
    'service 3: no icon called "nope" (have: plex, sonarr)',
    "service 4: must be an object",
  ])
})

test("ports must be whole numbers, not strings", () => {
  assert.match(parse([{ name: "A", port: "8080" }]).errors[0], /"port"/)
  assert.match(parse([{ name: "A", port: 80.5 }]).errors[0], /"port"/)
})

test("names must be unique, ignoring case", () => {
  assert.deepEqual(parse([{ name: "Plex", port: 1 }, { name: "plex", port: 2 }]).errors, [
    'service 2 (plex): "name" is used by another service',
  ])
})

test("the example Service list is valid with the shipped icons", () => {
  const shipped = new Set(["plex", "sonarr", "sabnzbd", "qbittorrent", "fronius"])
  const text = readFileSync(new URL("../services.example.json", import.meta.url), "utf8")
  assert.equal(parseServiceList(text, shipped).errors, undefined)
})
