#!/usr/bin/env node
import { ensureGlobalDirectories, GLOBAL_CONFIG_PATH } from "./daemon/config-resolver.js";
import { startDaemonServer } from "./daemon/server.js";
import { startStdioProxy } from "./proxy/stdio-proxy.js";

const command = process.argv[2] ?? "connect";

if (command === "daemon") {
  startDaemonServer();
} else if (command === "init") {
  ensureGlobalDirectories();
  console.log(`Initialized global config at: ${GLOBAL_CONFIG_PATH}`);
} else if (command === "connect") {
  startStdioProxy().catch((err) => {
    console.error("MCP Proxy error:", err);
    process.exit(1);
  });
} else {
  console.log("Usage: agent-council-mcp <connect | daemon | init>");
  process.exit(1);
}
