import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";

const level: LevelDefinition = {
  challenge: {
    id: "level-11",
    level: 11,
    account: "tilde11",
    title: "Quiet Network",
    difficulty: "advanced",
    description:
      "This server can reach a small internal network. A handover service is listening somewhere, but its address and interface are not documented. Investigate the network, resolve the internal name, and retrieve the current handover.",
    story:
      "The infrastructure team moved the handover endpoint behind an internal HTTP service. It has a landing page and a manual. The manual knows where the current key lives.",
    objectives: [
      "Inspect the network interfaces.",
      "Inspect listening sockets.",
      "Investigate local DNS resolution.",
      "Identify the internal HTTP service.",
      "Read its documentation.",
      "Request the current handover resource.",
    ],
    hints: [
      "A running service may be listening on a local port.",
      "DNS can reveal the address associated with a service name.",
      "Once you identify the service, inspect its landing page and documentation.",
    ],
    nextAccount: "tilde12",
    validation: withSecret([
      {
        kind: "any",
        label: "Inspect local network state",
        rules: [
          { kind: "command", name: "ip", label: "ip" },
          { kind: "command", name: "ss", label: "ss" },
        ],
      },
      {
        kind: "http",
        method: "GET",
        path: "/handoff/current",
        label: "Request the current handover endpoint",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde11" });
    ensureDir(fs, "/home/tilde11/notes", { owner: "tilde11", group: "tilde11" });
    putFile(
      fs,
      "/home/tilde11/notes/net.txt",
      `The internal handover service does not advertise itself on the
public interface. Check what is listening and ask the resolver.

Internal DNS names use the tilde.lan zone.
`,
      { owner: "tilde11", group: "tilde11", mode: 0o644 },
    );

    const system = createDefaultSystem({ user: "tilde11" });
    system.network.dnsRecords.push(
      { name: "handoff.tilde.lan", address: "10.42.0.53" },
      { name: "prometheus.tilde.lan", address: "10.42.0.61" },
      { name: "relay.tilde.lan", address: "10.42.0.17" },
      { name: "grafana.tilde.lan", address: "10.42.0.62" },
    );
    system.network.listeners.push(
      {
        protocol: "tcp",
        address: "0.0.0.0",
        port: 22,
        process: "sshd",
        pid: 312,
        user: "root",
      },
      {
        protocol: "tcp",
        address: "127.0.0.1",
        port: 631,
        process: "cupsd",
        pid: 521,
        user: "root",
      },
      {
        protocol: "tcp",
        address: "10.42.0.53",
        port: 8088,
        process: "handoff-http",
        pid: 622,
        user: "handoffd",
      },
    );
    system.network.httpServices.push({
      host: "10.42.0.53",
      port: 8088,
      name: "handoff-http",
      routes: [
        {
          path: "/",
          status: 200,
          contentType: "text/html",
          body: `<!doctype html>
<html>
<head><title>TILDE handoff service</title></head>
<body>
  <h1>TILDE handover relay</h1>
  <p>Operational handover interface. Authorized operators only.</p>
  <p>Read the <a href="/manual.txt">local manual</a> before requesting a key.</p>
  <pre>GET /handoff/current</pre>
</body>
</html>
`,
        },
        {
          path: "/manual.txt",
          status: 200,
          body: `TILDE HANDOFF SERVICE — LOCAL MANUAL
====================================

This endpoint exposes the current rotation handover record.

  GET /              Service landing page
  GET /manual.txt    This document
  GET /handoff/current
                     Current handover credential

The key rotates every ten minutes. Requests are logged.
Do not cache the current credential in public directories.
`,
        },
        {
          path: "/handoff/current",
          status: 200,
          body: "{{SECRET}}\n",
          secretKey: "tilde12",
        },
        {
          path: "/healthz",
          status: 200,
          body: "ok\n",
        },
      ],
    });
    return { fs, system };
  },
};

export default level;
