// services/scanService.js
const net = require("net");
const tls = require("tls");
const { expandCidr } = require("../utils/cidrUtils");
const { createPool } = require("../utils/concurrency");

function parsePorts(portString) {
  // Accept formats: "22,80,443", "1-1024", "22,80-90"
  const parts = portString.split(",");
  const ports = new Set();

  for (let p of parts) {
    p = p.trim();
    if (!p) continue;
    if (p.includes("-")) {
      const [start, end] = p.split("-").map(Number);
      if (isNaN(start) || isNaN(end)) continue;
      for (let i = Math.max(1, start); i <= Math.min(65535, end); i++)
        ports.add(i);
    } else {
      const n = Number(p);
      if (!isNaN(n) && n >= 1 && n <= 65535) ports.add(n);
    }
  }
  return Array.from(ports).sort((a, b) => a - b);
}

function randomizeArray(arr) {
  // Fisher-Yates = this is used to randomize port scan order
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Simple delay
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scanPort(ip, port, { timeout = 3000 }) {
  return new Promise((resolve) => {
    const start = Date.now();
    let status = "filtered";
    let banner = "";
    let bannerRaw = "";
    let bannerHeaders = "";
    let bannerBody = "";
    let socket;
    let finished = false;

    function finalize() {
      if (finished) return;
      finished = true;
      try {
        if (socket) socket.destroy();
      } catch (e) {}
      resolve({
        ip,
        port,
        status,
        banner: banner ? banner.trim() : "",
        bannerRaw: bannerRaw ? bannerRaw.trim() : "",
        bannerHeaders: bannerHeaders || "",
        bannerBody: bannerBody || "",
        elapsed: Date.now() - start,
      });
    }

    function handleData(data) {
      try {
        banner += data.toString("utf8", 0, 4096);
      } catch (e) {
        banner += "<binary>";
      }

      // preserve raw banner
      bannerRaw = banner;

      // If this looks like an HTTP response, parse status line + headers and a short body snippet
      let processed = banner;
      try {
        const isHTTP = /^HTTP\//i.test(banner);
        const hasHTML = /<html/i.test(banner);
        if (isHTTP) {
          const parts = banner.split("\r\n\r\n");
          const head = parts[0] || banner;
          const body = parts.slice(1).join("\r\n\r\n") || "";
          const lines = head.split("\r\n");
          const statusLine = lines.shift();
          const headers = lines.map((l) => l.trim()).filter(Boolean);
          let bodySnippet = body.replace(/<[^>]+>/g, ""); // strip HTML tags
          bodySnippet = bodySnippet.trim().slice(0, 2000);
          processed =
            statusLine +
            "\n" +
            headers.join("\n") +
            (bodySnippet ? "\n\n" + bodySnippet : "");
          bannerHeaders = headers.join("\n");
          bannerBody = bodySnippet;
        } else if (hasHTML) {
          // non-HTTP services returning HTML: show a short text snippet only (strip tags)
          let s = banner.replace(/<[^>]+>/g, "");
          s = s.trim().slice(0, 2000);
          processed = s;
          bannerBody = s;
        }
      } catch (e) {
        // fall back to raw banner on parse errors
        processed = banner;
      }

      // store processed banner (short summary) while keeping raw copy
      banner = processed;
      console.log(`Banner captured from ${ip}:${port}: ${banner}`);
      finalize();
    }

    const fallbackMs = Math.max(800, Math.min(timeout, 2000));
    const tlsPorts = new Set([443, 8443, 9443]);
    const httpPorts = new Set([80, 8080, 8000, 3000, 5000]);

    // TLS-capable ports: perform a TLS handshake and try to read cert + response
    if (tlsPorts.has(port)) {
      try {
        socket = tls.connect(
          {
            host: ip,
            port,
            servername: ip,
            rejectUnauthorized: false,
            timeout,
          },
          () => {
            status = "open";
            try {
              const cert =
                socket.getPeerCertificate && socket.getPeerCertificate();
              if (cert && Object.keys(cert).length)
                banner +=
                  "TLS CN=" +
                  (cert.subject && cert.subject.CN
                    ? cert.subject.CN
                    : JSON.stringify(cert.subject || {}));
            } catch (e) {}
            socket.on("data", handleData);
            try {
              socket.write("GET / HTTP/1.0\r\nHost: " + ip + "\r\n\r\n");
            } catch (e) {}
            setTimeout(finalize, fallbackMs);
          }
        );

        socket.on("error", (err) => {
          if (!finished) {
            if (err && err.code === "ECONNREFUSED") status = "closed";
            else status = "filtered";
            finalize();
          }
        });
        socket.setTimeout(timeout, () => {
          if (!finished) {
            status = "filtered";
            finalize();
          }
        });
      } catch (e) {
        finalize();
      }

      return;
    }

    // Plain TCP sockets
    socket = new net.Socket();
    socket.setTimeout(timeout);

    socket.on("connect", () => {
      status = "open";
      // attach handler before sending probe
      socket.on("data", handleData);

      // protocol-specific lightweight probes
      try {
        if (httpPorts.has(port)) {
          socket.write("GET / HTTP/1.0\r\nHost: " + ip + "\r\n\r\n");
        } else if (port === 6379) {
          // Redis
          socket.write("*1\r\n$4\r\nPING\r\n");
        } else if (port === 5432) {
          // PostgreSQL SSLRequest
          const buf = Buffer.alloc(8);
          buf.writeInt32BE(8, 0);
          buf.writeInt32BE(80877103, 4);
          socket.write(buf);
        } else {
          socket.write("\r\n");
        }
      } catch (e) {}

      setTimeout(finalize, fallbackMs);
    });

    socket.on("timeout", () => {
      if (!finished) {
        status = "filtered";
        finalize();
      }
    });
    socket.on("error", (err) => {
      if (!finished) {
        if (err && err.code === "ECONNREFUSED") status = "closed";
        else status = "filtered";
        finalize();
      }
    });

    try {
      socket.connect(port, ip);
    } catch (e) {
      finalize();
    }
  });
}

async function scanSingleHost(ip, ports, options) {
  const {
    concurrency = 200,
    timeout = 3000,
    randomDelay = true,
    delayMin = 5,
    delayMax = 100,
  } = options;

  const pool = createPool(concurrency);
  let portsToScan = [...ports];
  if (randomDelay) portsToScan = randomizeArray(portsToScan);

  const hostResult = {
    ip,
    startedAt: new Date().toISOString(),
    ports: [],
    elapsed: 0,
  };

  const startAll = Date.now();

  const promises = portsToScan.map((port) =>
    pool.run(async () => {
      // optional small random delay before each scan to reduce burstiness
      if (randomDelay && (delayMin > 0 || delayMax > 0)) {
        const d =
          Math.floor(Math.random() * (delayMax - delayMin + 1)) + delayMin;
        console.log(`Delay: ${d}ms for port ${port} and IP ${ip}`);
        // delay in milliseconds (small)
        await wait(d);
      }
      const r = await scanPort(ip, port, { timeout });
      return r;
    })
  );

  const individualResults = await Promise.all(promises);
  hostResult.ports = individualResults.sort((a, b) => a.port - b.port);
  hostResult.elapsed = Date.now() - startAll;
  hostResult.finishedAt = new Date().toISOString();
  return hostResult;
}

/**
 * Main entry: target can be an IPv4, hostname, or CIDR.
 * portsString: "22,80,443" or "1-1024"
 */
async function scan(target, portsString, options = {}) {
  const parsedPorts = parsePorts(portsString);
  if (parsedPorts.length === 0) throw new Error("No valid ports parsed.");

  // Determine target hosts: if CIDR -> expand, else single host (allow hostname too)
  let hosts = [];
  if (target.includes("/")) {
    hosts = expandCidr(target);
    if (!hosts || hosts.length === 0) {
      throw new Error("Invalid or empty CIDR.");
    }
  } else {
    hosts = [target];
  }

  // Randomize host order slightly
  hosts = randomizeArray(hosts);

  const overallStart = Date.now();
  const results = [];
  for (let host of hosts) {
    // We scan hosts sequentially by default to avoid too many simultaneous connections overall.
    // Within each host scanning we use concurrency option.
    const hostRes = await scanSingleHost(host, parsedPorts, options);
    results.push(hostRes);
  }

  const overallElapsed = Date.now() - overallStart;
  return {
    target,
    hostsScanned: results.length,
    parsedPortsCount: parsedPorts.length,
    totalElapsed: overallElapsed,
    results,
  };
}

module.exports = {
  scan,
};
