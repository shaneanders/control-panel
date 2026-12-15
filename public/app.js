import { ageText, layoutKey, serviceUrl, statusText } from "./model.js"

const grid = document.getElementById("tiles")
const banner = document.getElementById("errors")
const checked = document.getElementById("checked")

let tiles = new Map()
let layout = ""
let checkedAt = null
let serverOffline = false
let checkSeconds = 15
let timer = null

function tile(service) {
  const a = document.createElement("a")
  a.className = "tile"
  a.href = serviceUrl(location, service)

  if (service.icon) {
    const img = document.createElement("img")
    img.src = `/icons/${encodeURIComponent(service.icon)}.svg`
    img.alt = ""
    img.className = "logo"
    a.append(img)
  } else {
    const letter = document.createElement("span")
    letter.className = "logo letter"
    letter.setAttribute("aria-hidden", "true")
    letter.textContent = [...service.name][0].toUpperCase()
    a.append(letter)
  }

  const name = document.createElement("span")
  name.className = "name"
  name.textContent = service.name
  const status = document.createElement("span")
  status.className = "status"
  const detail = document.createElement("span")
  detail.className = "detail"
  a.append(name, status, detail)
  return a
}

function render(data) {
  const key = layoutKey(data.services)
  if (key !== layout) {
    layout = key
    tiles = new Map(data.services.map((s) => [s.name, tile(s)]))
    grid.replaceChildren(...tiles.values())
  }
  for (const s of data.services) {
    const el = tiles.get(s.name)
    el.dataset.status = s.status
    el.querySelector(".status").textContent = statusText(s)
    // Why it's down; nothing when up, so a healthy grid stays quiet.
    el.querySelector(".detail").textContent = s.status === "down" ? s.detail : ""
    el.title = [s.name, statusText(s), s.status === "down" ? s.detail : ""].filter(Boolean).join(" · ")
  }

  banner.hidden = data.errors.length === 0
  banner.replaceChildren(...data.errors.map((e) => {
    const li = document.createElement("li")
    li.textContent = e
    return li
  }))

  document.getElementById("empty").hidden = data.services.length > 0 || data.errors.length > 0
}

function showChecked() {
  if (serverOffline) checked.textContent = "panel server not answering"
  else checked.textContent = checkedAt ? `checked ${ageText(Date.now() - checkedAt)}` : "checking…"
  checked.classList.toggle("stale", serverOffline)
}

async function poll() {
  clearTimeout(timer)
  try {
    const res = await fetch("/api/status", { cache: "no-store" })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    checkSeconds = data.checkSeconds
    checkedAt = data.checkedAt
    serverOffline = false
    render(data)
  } catch {
    serverOffline = true
  }
  showChecked()
  // Ask again when the server's next round should be done.
  if (!document.hidden) timer = setTimeout(poll, checkSeconds * 1000)
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearTimeout(timer)
  else poll()
})
setInterval(showChecked, 1000)
poll()
