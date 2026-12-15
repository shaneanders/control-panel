# Glossary

**Panel**
The single home-network homepage that lists every Service and links to it. It opens Services and reports on them, but never starts, stops or changes them.

**Service**
One self-hosted application, run in a container on the home server, that has a web UI a person opens in a browser (e.g. Sonarr, Plex). A Service corresponds to one stack folder in `media-docker`.

**Service list**
The hand-kept record of which Services the Panel shows, and how to reach each one. Adding a Service to `media-docker` does not put it on the Panel until it is added to the Service list.

**Tile**
The Panel's representation of one Service: its name, a link to its web UI, and its Status.

**Status**
Whether a Service's web UI is currently answering: _up_ or _down_. Status says nothing about whether the Service is healthy internally (e.g. Sonarr up but its indexers failing is still _up_).

**Home server**
The one machine on the LAN that runs every Service and the Panel. Services are addressed by the same host name the browser used to reach the Panel.
