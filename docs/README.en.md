# agent-council-mcp documentation

[Tiếng Việt](README.md) | **English** · [Project README](../README.en.md)

New to the project? Follow the [quickstart](../README.en.md#quickstart) to build it, configure a specialist, and connect an MCP client.

## Basic Design

| Document | Covers |
| --- | --- |
| [00 · Overview and architecture](00-OVERVIEW-AND-ARCHITECTURE.md) | Client, proxy, and daemon connections; where data is processed and stored. |
| [01 · Configuration and storage](01-CONFIG-AND-STORAGE-SPEC.md) | Settings, overrides, Markdown reports, and SQLite. |
| [02 · MCP tools and protocol](02-MCP-TOOLS-AND-PROTOCOL.md) | Inputs, results, and lifecycle of the eight MCP tools. |
| [03 · Sandbox, worker, and orchestrator](03-SANDBOX-WORKER-AND-ORCHESTRATOR-PROMPT.md) | Read access, security limitations, and delegation workflow. |
| [04 · Project structure and roadmap](04-IMPLEMENTATION-ROADMAP-AND-STRUCTURE.md) | Implemented components, open work, and verification. |

The original MVP review notes are only available in Vietnamese. Use the Basic Design pages above for current behavior.

## Maintaining translations

Update both language versions in the same change when editing technical content or examples. Keep command names, tool names, JSON fields, and statuses identical; use relative links in both directions between corresponding pages.
