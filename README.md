# control-panel

The homepage for the home network: one tile per self-hosted Service, linking to
its web UI and showing whether it is up. See [GLOSSARY.md](GLOSSARY.md) for the
terms used here.

It only opens and reports on Services; it never starts, stops or changes them,
so it has no access to Docker.

## How it works

- The server reads the **Service list** (`services.json`) and checks every
  Service every 15 seconds on the Home server's published ports. Any HTTP
  answer, including a login page, a 401 or a redirect, counts as **up**. A
  refused connection, or no answer within 2 seconds, counts as **down**.
- The page asks `/api/status` once per check round, and not while its tab is
  hidden.
- Links use the host name the browser used to open the Panel, so
  `http://server/` links to `http://server:8989/` and so on.
- The Service list is read again every round, so edits show up without a
  restart. If it's broken, the page shows what's wrong above the last good
  tiles, and the same message goes to the container log.

## The Service list

A JSON array, one object per Service:

```json
[
  { "name": "Plex", "port": 32400, "path": "/web", "icon": "plex" },
  { "name": "Sonarr", "port": 8989, "icon": "sonarr" }
]
```

| Field    | Required | Default  | Meaning                                         |
| -------- | -------- | -------- | ----------------------------------------------- |
| `name`   | yes      |          | Shown on the tile; unique                       |
| `port`   | yes      |          | The port the Service publishes on the server    |
| `path`   | no       | `/`      | Where its web UI starts                         |
| `scheme` | no       | `http`   | `http` or `https`                               |
| `icon`   | no       | a letter | A file in `public/icons/` without `.svg`        |

Logos come from [dashboard-icons](https://github.com/homarr-labs/dashboard-icons)
(Apache-2.0). To add one, drop its SVG into `public/icons/` and rebuild.

## Settings

| Variable        | Default                | Meaning                               |
| --------------- | ---------------------- | ------------------------------------- |
| `PORT`          | `8080`                 | Port the Panel listens on             |
| `SERVICES_FILE` | `services.json`        | The Service list (`/config/services.json` in the image) |
| `CHECK_HOST`    | `host.docker.internal` | Where Services are checked            |
| `CHECK_SECONDS` | `15`                   | Seconds between checks, at least 5    |

## Development

```sh
just dev              # services.json, or services.example.json, checked on localhost
just dev 192.168.1.20 # checked on the Home server instead
just test
just build
```

## Deploying

The stack lives in `media-docker/control-panel/`, next to its `services.json`,
and `update.sh` picks it up. Images are published to
`ghcr.io/shaneanders/control-panel` by pushing a `vX.Y.Z` tag that matches
`package.json`.
