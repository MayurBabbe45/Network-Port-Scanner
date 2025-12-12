# Advanced Port Scanner

A small, configurable TCP port scanner with a web UI built on Node.js + Express and EJS views. It supports scanning single hosts or CIDR ranges, configurable port lists or ranges, concurrency and timeouts. The UI shows per-host results, banners (where available), and helpful export/copy features.

This repository is intended for educational and authorized network testing only. Do not scan systems you do not own or have permission to test.

---

## Features

- Scan single hosts or CIDR ranges (e.g. `192.168.1.1` or `192.168.1.0/24`).
- Port specification by comma or range (e.g. `22,80,443` or `1-1024`).
- Per-host concurrent port probing with configurable concurrency and timeouts.
- Basic protocol probes for common services (HTTP, TLS, Redis, PostgreSQL, generic banners).
- Web UI (EJS) with accordion per-host, open/closed/filtered badges, copy/export of results, and filter to show open ports only.

---

## Prerequisites

- Node.js (v14+ recommended)
- npm

---

## Installation

Clone the repo and install dependencies:

```bash
git clone <repo-url> "Advanced Port Scanner"
cd "Advanced Port Scanner"
npm install
```

If you prefer automatic restarts while developing, install `nodemon` (dev dependency):

```bash
npm install --save-dev nodemon
```

Add any environment settings to a `.env` file if needed (this project uses minimal configuration by default).

---

## Running the App

Start the server (development):

```bash
npx nodemon server.js
```

Or with plain Node:

```bash
node server.js
```

Open your browser at: `http://localhost:3000`

---

## Usage (Web UI)

- Open the home page.
- Fill `Target` with a single IP/hostname or a CIDR (e.g. `192.168.1.0/28`).
- Fill `Ports` using comma-separated ports or ranges (`22,80,443` or `1-1024`).
- Adjust `Concurrency` and `Timeout` as needed.
- Click `Start Scan`.

On the results page you can:
- See summary cards (target, hosts scanned, ports, total time).
- Expand a host to view the table of scanned ports (status, banner snippet, elapsed time).
- Toggle `Show open ports only` to hide closed/filtered rows.
- Use `Export` to download the raw JSON result or `Copy` to copy options to clipboard.

---

## Example: Localhost scan

If you want to capture banners, run a local service first. For a quick HTTP banner example:

```bash
# start a simple HTTP server on port 8080
python -m http.server 8080
```

Then use the web UI and set:

- Target: `127.0.0.1`
- Ports: `80,8080,22`

This will probe common ports on your machine — HTTP servers typically return an HTTP response header which the scanner can capture as a banner.

Notes:
- Many services do not send plain-text banners until a protocol handshake occurs (for example, HTTPS/TLS). The scanner attempts lightweight probes (e.g. `GET /` for HTTP, TLS handshake for common TLS ports, Redis `PING`) but some protocols require more advanced probes.

---

## How banner capture works (brief)

- The scanner opens a TCP connection and attempts lightweight, safe probes depending on the port (HTTP `GET`, Redis `PING`, PostgreSQL SSLRequest, or a newline for generic services).
- For TLS ports the scanner performs a TLS handshake (without verifying certs) and attempts to read the server certificate common name and any textual response.
- Some services require protocol-specific handshakes and will not return a banner for a generic probe — this is expected.

If you consistently get empty banners for a given service, try:
- Increasing the `Timeout` value in the UI.
- Scanning a host that is known to run a service (or start a test server locally).
- Adding a protocol-specific probe if you control the code (e.g., for custom binary protocols).

---

## Configuration Options

- `concurrency` — number of concurrent probes per host (default in UI: 200). Lower this to reduce load.
- `timeout` — TCP read/connect timeout in milliseconds.
- `randomDelay` — enable small randomized per-probe delays to reduce bursts.
- `delayMin` / `delayMax` — range for random delay in ms.

These are passed from the UI to `scanService.scan()` and respected during scanning.

---

## Troubleshooting

- If the UI appears unstyled, hard-refresh the browser (Ctrl+F5) to clear cached CSS/JS.
- If the accordion or dropdowns do not expand, ensure Bootstrap's JS is loaded (check browser console for errors).
- If scans are slow, reduce `concurrency` or increase `timeout` appropriately.
- Check server logs (console where `server.js` runs) — banner-capture and timeout logs are printed to help debugging.

---

## Security & Legal

This tool is for authorized testing only. Scanning networks without permission can violate law and terms of service. Only scan hosts you own or have explicit authorization to test.

---

## Contributing

Contributions are welcome. Open a PR with clear changes and keep network-scanning-related code well-documented and ethically used.

---

## License

MIT (or change as appropriate)

---

If you'd like, I can also add a short `examples/` folder with pre-made form presets or a small CLI wrapper to run scans from the command line.
