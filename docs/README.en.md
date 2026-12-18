# agent-council-mcp documentation

[Tiếng Việt](README.md) | **English** · [Project README](../README.en.md)

New to the project? See the [quickstart](../README.en.md#quickstart) or choose one of the guides below.

## User guides

| Guide | Covers |
| --- | --- |
| [Installation and MCP connection](guides/installation.md) | Manual Setup, `npx` from GitHub, and `stdio` settings for both methods. |
| [Configuration](guides/configuration.md) | Choosing an endpoint and model, keeping credentials out of the repo, and overriding per project. |
| [Your first session](guides/usage.md) | Dispatching a task, reading reports, requesting a revision, and saving a proposal. |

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
