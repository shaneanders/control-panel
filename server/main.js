import { readFile } from "node:fs/promises"
import { createServer } from "node:http"
import { fileURLToPath } from "node:url"
import { createApp, iconNames, loadStatic } from "./app.js"
import { createChecker } from "./checker.js"
import { readConfig } from "./config.js"
import { parseServiceList } from "./services.js"
import { checkService } from "./status.js"

const { config, errors } = readConfig(process.env)
if (errors) {
  for (const e of errors) console.error(`control-panel: ${e}`)
  process.exit(1)
}

const files = loadStatic(fileURLToPath(new URL("../public", import.meta.url)))
const icons = iconNames(files)

// Logged only when they change, not every round.
let lastLogged = ""
async function loadList() {
  let list
  try {
    list = parseServiceList(await readFile(config.servicesFile, "utf8"), icons)
  } catch (e) {
    list = { errors: [e.code === "ENOENT" ? "file not found" : e.message] }
  }
  if (list.errors) list.errors = list.errors.map((e) => `${config.servicesFile}: ${e}`)
  const logged = (list.errors || []).join("\n")
  if (logged !== lastLogged) {
    if (logged) console.error(logged)
    else if (lastLogged) console.log(`control-panel: ${config.servicesFile} is valid again`)
    lastLogged = logged
  }
  return list
}

const checker = createChecker({ loadList, check: (s) => checkService(config.checkHost, s) })
const server = createServer(createApp({ checker, files, checkSeconds: config.checkSeconds }))

// Chained rather than setInterval so a slow round never overlaps the next.
let timer = null
async function check() {
  await checker.refresh()
  timer = setTimeout(check, config.checkSeconds * 1000)
}

server.listen(config.port, () => {
  console.log(`control-panel: http://localhost:${config.port} checking ${config.servicesFile} on ${config.checkHost} every ${config.checkSeconds}s`)
  check()
})

// As PID 1 in a container, Node gets no default signal handling.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    clearTimeout(timer)
    server.close(() => process.exit(0))
    server.closeAllConnections()
  })
}
